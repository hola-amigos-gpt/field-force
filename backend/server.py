from fastapi import FastAPI, APIRouter, HTTPException, Depends, status
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional
import uuid
from datetime import datetime, timedelta
import jwt
import bcrypt
from bson import ObjectId

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# JWT Configuration
JWT_SECRET = os.environ.get('JWT_SECRET', 'your-secret-key-change-in-production')
JWT_ALGORITHM = 'HS256'
ACCESS_TOKEN_EXPIRE_MINUTES = 1440  # 24 hours

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Security
security = HTTPBearer()

# User roles
class UserRole:
    SUPER_ADMIN = "super_admin"
    SALESMAN = "salesman"
    DRIVER = "driver"

# Pydantic Models
class UserBase(BaseModel):
    username: str
    role: str
    full_name: str
    is_active: bool = True

class UserCreate(BaseModel):
    username: str
    password: str
    role: str
    full_name: str

class UserResponse(BaseModel):
    id: str
    username: str
    role: str
    full_name: str
    is_active: bool
    created_at: datetime

class LoginRequest(BaseModel):
    username: str
    password: str

class LoginResponse(BaseModel):
    access_token: str
    token_type: str
    user: UserResponse

class ShopVisit(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    salesman_id: str
    shop_name: str
    owner_contact: str
    owner_name: str
    location: dict  # {latitude: float, longitude: float, address: str}
    shop_image: str  # base64 encoded image
    order_received: bool
    order_amount: Optional[float] = None
    quoted_price: Optional[float] = None
    discount_given: Optional[float] = None
    categories: Optional[List[str]] = []
    products_offered: Optional[List[str]] = []
    competitor_info: Optional[str] = None
    is_closed: bool = False
    follow_up_date: Optional[datetime] = None
    follow_up_notes: Optional[str] = None
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class ShopVisitCreate(BaseModel):
    shop_name: str
    owner_contact: str
    owner_name: str
    location: dict
    shop_image: str
    order_received: bool
    order_amount: Optional[float] = None
    quoted_price: Optional[float] = None
    discount_given: Optional[float] = None
    categories: Optional[List[str]] = []
    products_offered: Optional[List[str]] = []
    competitor_info: Optional[str] = None
    is_closed: bool = False
    follow_up_date: Optional[datetime] = None
    follow_up_notes: Optional[str] = None

class DiscountLimit(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    salesman_id: str
    max_discount_percentage: float
    created_by: str
    created_at: datetime = Field(default_factory=datetime.utcnow)

class DiscountLimitCreate(BaseModel):
    salesman_id: str
    max_discount_percentage: float

class AttendanceRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    user_id: str
    user_role: str
    check_in_time: datetime
    check_in_location: dict  # {latitude: float, longitude: float, address: str}
    check_out_time: Optional[datetime] = None
    check_out_location: Optional[dict] = None
    total_hours: Optional[float] = None
    date: str  # YYYY-MM-DD format
    created_at: datetime = Field(default_factory=datetime.utcnow)
    updated_at: datetime = Field(default_factory=datetime.utcnow)

class AttendanceCheckIn(BaseModel):
    location: dict  # {latitude: float, longitude: float, address: str}

class AttendanceCheckOut(BaseModel):
    location: dict  # {latitude: float, longitude: float, address: str}

# Helper Functions
def hash_password(password: str) -> str:
    return bcrypt.hashpw(password.encode('utf-8'), bcrypt.gensalt()).decode('utf-8')

def verify_password(password: str, hashed: str) -> bool:
    return bcrypt.checkpw(password.encode('utf-8'), hashed.encode('utf-8'))

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, JWT_SECRET, algorithm=JWT_ALGORITHM)
    return encoded_jwt

async def get_current_user(credentials: HTTPAuthorizationCredentials = Depends(security)):
    try:
        token = credentials.credentials
        payload = jwt.decode(token, JWT_SECRET, algorithms=[JWT_ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Could not validate credentials",
            )
    except jwt.PyJWTError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Could not validate credentials",
        )
    
    user = await db.users.find_one({"username": username})
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="User not found",
        )
    return user

async def get_current_admin(current_user: dict = Depends(get_current_user)):
    if current_user.get("role") != UserRole.SUPER_ADMIN:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Not enough permissions"
        )
    return current_user

# API Routes
@api_router.get("/")
async def root():
    return {"message": "Business Field Force API"}

# Authentication Routes
@api_router.post("/auth/login", response_model=LoginResponse)
async def login(login_data: LoginRequest):
    user = await db.users.find_one({"username": login_data.username})
    if not user or not verify_password(login_data.password, user["password"]):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password"
        )
    
    if not user.get("is_active", True):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Account is disabled"
        )
    
    access_token = create_access_token(data={"sub": user["username"]})
    
    user_response = UserResponse(
        id=str(user["_id"]),
        username=user["username"],
        role=user["role"],
        full_name=user["full_name"],
        is_active=user["is_active"],
        created_at=user["created_at"]
    )
    
    return LoginResponse(
        access_token=access_token,
        token_type="bearer",
        user=user_response
    )

@api_router.get("/auth/me", response_model=UserResponse)
async def get_current_user_info(current_user: dict = Depends(get_current_user)):
    return UserResponse(
        id=str(current_user["_id"]),
        username=current_user["username"],
        role=current_user["role"],
        full_name=current_user["full_name"],
        is_active=current_user["is_active"],
        created_at=current_user["created_at"]
    )

# User Management Routes (Admin only)
@api_router.post("/users", response_model=UserResponse)
async def create_user(user_data: UserCreate, current_user: dict = Depends(get_current_admin)):
    # Check if username already exists
    existing_user = await db.users.find_one({"username": user_data.username})
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Username already registered"
        )
    
    # Validate role
    if user_data.role not in [UserRole.SUPER_ADMIN, UserRole.SALESMAN, UserRole.DRIVER]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid role"
        )
    
    # Hash password and create user
    hashed_password = hash_password(user_data.password)
    user_dict = {
        "username": user_data.username,
        "password": hashed_password,
        "role": user_data.role,
        "full_name": user_data.full_name,
        "is_active": True,
        "created_at": datetime.utcnow(),
        "created_by": str(current_user["_id"])
    }
    
    result = await db.users.insert_one(user_dict)
    user_dict["_id"] = result.inserted_id
    
    return UserResponse(
        id=str(user_dict["_id"]),
        username=user_dict["username"],
        role=user_dict["role"],
        full_name=user_dict["full_name"],
        is_active=user_dict["is_active"],
        created_at=user_dict["created_at"]
    )

@api_router.get("/users", response_model=List[UserResponse])
async def get_users(current_user: dict = Depends(get_current_admin)):
    users = await db.users.find({}, {"password": 0}).to_list(100)
    return [
        UserResponse(
            id=str(user["_id"]),
            username=user["username"],
            role=user["role"],
            full_name=user["full_name"],
            is_active=user["is_active"],
            created_at=user["created_at"]
        )
        for user in users
    ]

@api_router.delete("/users/{user_id}")
async def delete_user(user_id: str, current_user: dict = Depends(get_current_admin)):
    # Don't allow deleting self
    if str(current_user["_id"]) == user_id:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot delete your own account"
        )
    
    result = await db.users.delete_one({"_id": ObjectId(user_id)})
    if result.deleted_count == 0:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="User not found"
        )
    
    return {"message": "User deleted successfully"}

# Shop Visit Routes
@api_router.post("/shop-visits", response_model=ShopVisit)
async def create_shop_visit(visit_data: ShopVisitCreate, current_user: dict = Depends(get_current_user)):
    visit_dict = visit_data.dict()
    visit_dict["salesman_id"] = str(current_user["_id"])
    visit_dict["id"] = str(uuid.uuid4())
    visit_dict["created_at"] = datetime.utcnow()
    visit_dict["updated_at"] = datetime.utcnow()
    
    await db.shop_visits.insert_one(visit_dict)
    return ShopVisit(**visit_dict)

@api_router.get("/shop-visits", response_model=List[ShopVisit])
async def get_shop_visits(current_user: dict = Depends(get_current_user)):
    if current_user["role"] == UserRole.SUPER_ADMIN:
        # Admin can see all visits
        visits = await db.shop_visits.find().to_list(1000)
    else:
        # Salesman can only see their own visits
        visits = await db.shop_visits.find({"salesman_id": str(current_user["_id"])}).to_list(1000)
    
    return [ShopVisit(**visit) for visit in visits]

@api_router.get("/shop-visits/follow-ups")
async def get_follow_ups(current_user: dict = Depends(get_current_user)):
    query = {
        "is_closed": True,
        "follow_up_date": {"$gte": datetime.utcnow()}
    }
    
    if current_user["role"] != UserRole.SUPER_ADMIN:
        query["salesman_id"] = str(current_user["_id"])
    
    follow_ups = await db.shop_visits.find(query).to_list(100)
    return [ShopVisit(**visit) for visit in follow_ups]

# Attendance Routes
@api_router.post("/attendance/check-in", response_model=AttendanceRecord)
async def check_in(check_in_data: AttendanceCheckIn, current_user: dict = Depends(get_current_user)):
    # Check if user already has an active check-in for today
    today = datetime.utcnow().strftime('%Y-%m-%d')
    existing_record = await db.attendance.find_one({
        "user_id": str(current_user["_id"]),
        "date": today,
        "check_out_time": None
    })
    
    if existing_record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You are already checked in for today"
        )
    
    # Create new attendance record
    attendance_dict = {
        "id": str(uuid.uuid4()),
        "user_id": str(current_user["_id"]),
        "user_role": current_user["role"],
        "check_in_time": datetime.utcnow(),
        "check_in_location": check_in_data.location,
        "check_out_time": None,
        "check_out_location": None,
        "total_hours": None,
        "date": today,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow()
    }
    
    await db.attendance.insert_one(attendance_dict)
    return AttendanceRecord(**attendance_dict)

@api_router.post("/attendance/check-out", response_model=AttendanceRecord)
async def check_out(check_out_data: AttendanceCheckOut, current_user: dict = Depends(get_current_user)):
    # Find active check-in record for today
    today = datetime.utcnow().strftime('%Y-%m-%d')
    attendance_record = await db.attendance.find_one({
        "user_id": str(current_user["_id"]),
        "date": today,
        "check_out_time": None
    })
    
    if not attendance_record:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active check-in found for today"
        )
    
    # Calculate total hours
    check_out_time = datetime.utcnow()
    check_in_time = attendance_record["check_in_time"]
    total_hours = (check_out_time - check_in_time).total_seconds() / 3600
    
    # Update record with check-out information
    update_data = {
        "check_out_time": check_out_time,
        "check_out_location": check_out_data.location,
        "total_hours": round(total_hours, 2),
        "updated_at": datetime.utcnow()
    }
    
    await db.attendance.update_one(
        {"_id": attendance_record["_id"]},
        {"$set": update_data}
    )
    
    # Get updated record
    updated_record = await db.attendance.find_one({"_id": attendance_record["_id"]})
    return AttendanceRecord(**updated_record)

@api_router.get("/attendance/status")
async def get_attendance_status(current_user: dict = Depends(get_current_user)):
    today = datetime.utcnow().strftime('%Y-%m-%d')
    attendance_record = await db.attendance.find_one({
        "user_id": str(current_user["_id"]),
        "date": today
    })
    
    if not attendance_record:
        return {
            "checked_in": False,
            "check_in_time": None,
            "total_hours_today": 0
        }
    
    return {
        "checked_in": attendance_record["check_out_time"] is None,
        "check_in_time": attendance_record["check_in_time"],
        "check_out_time": attendance_record.get("check_out_time"),
        "total_hours_today": attendance_record.get("total_hours", 0)
    }

@api_router.get("/attendance/records", response_model=List[AttendanceRecord])
async def get_attendance_records(current_user: dict = Depends(get_current_user)):
    if current_user["role"] == UserRole.SUPER_ADMIN:
        # Admin can see all attendance records
        records = await db.attendance.find().sort("created_at", -1).to_list(100)
    else:
        # Users can only see their own records
        records = await db.attendance.find({"user_id": str(current_user["_id"])}).sort("created_at", -1).to_list(50)
    
    return [AttendanceRecord(**record) for record in records]

# Discount Management Routes
@api_router.post("/discount-limits", response_model=DiscountLimit)
async def set_discount_limit(limit_data: DiscountLimitCreate, current_user: dict = Depends(get_current_admin)):
    # Check if salesman exists
    salesman = await db.users.find_one({"_id": ObjectId(limit_data.salesman_id)})
    if not salesman:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Salesman not found"
        )
    
    # Update existing or create new limit
    limit_dict = limit_data.dict()
    limit_dict["created_by"] = str(current_user["_id"])
    limit_dict["created_at"] = datetime.utcnow()
    limit_dict["id"] = str(uuid.uuid4())
    
    # Remove existing limit for this salesman
    await db.discount_limits.delete_many({"salesman_id": limit_data.salesman_id})
    
    # Insert new limit
    await db.discount_limits.insert_one(limit_dict)
    return DiscountLimit(**limit_dict)

@api_router.get("/discount-limits")
async def get_discount_limits(current_user: dict = Depends(get_current_admin)):
    limits = await db.discount_limits.find().to_list(100)
    return [DiscountLimit(**limit) for limit in limits]

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("startup")
async def startup_event():
    # Create default super admin if none exists
    existing_admin = await db.users.find_one({"role": UserRole.SUPER_ADMIN})
    if not existing_admin:
        default_admin = {
            "username": "admin",
            "password": hash_password("admin123"),
            "role": UserRole.SUPER_ADMIN,
            "full_name": "Super Administrator",
            "is_active": True,
            "created_at": datetime.utcnow()
        }
        await db.users.insert_one(default_admin)
        logger.info("Default admin created: username=admin, password=admin123")

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()