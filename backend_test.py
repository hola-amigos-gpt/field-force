#!/usr/bin/env python3
"""
Field Force Business App Backend API Tests
Tests all backend APIs including authentication, user management, shop visits, and discount management.
"""

import requests
import json
import base64
from datetime import datetime, timedelta
import uuid

# Configuration
BACKEND_URL = "https://sales-tracker-137.preview.emergentagent.com/api"
DEFAULT_ADMIN_USERNAME = "admin"
DEFAULT_ADMIN_PASSWORD = "admin123"

class FieldForceAPITester:
    def __init__(self):
        self.admin_token = None
        self.salesman_token = None
        self.salesman_id = None
        self.test_results = []
        
    def log_test(self, test_name, success, message, details=None):
        """Log test results"""
        result = {
            "test": test_name,
            "success": success,
            "message": message,
            "details": details,
            "timestamp": datetime.now().isoformat()
        }
        self.test_results.append(result)
        status = "✅ PASS" if success else "❌ FAIL"
        print(f"{status}: {test_name} - {message}")
        if details and not success:
            print(f"   Details: {details}")
    
    def test_admin_login(self):
        """Test admin login with default credentials"""
        try:
            response = requests.post(f"{BACKEND_URL}/auth/login", json={
                "username": DEFAULT_ADMIN_USERNAME,
                "password": DEFAULT_ADMIN_PASSWORD
            })
            
            if response.status_code == 200:
                data = response.json()
                if "access_token" in data and "user" in data:
                    self.admin_token = data["access_token"]
                    user = data["user"]
                    if user["role"] == "super_admin" and user["username"] == DEFAULT_ADMIN_USERNAME:
                        self.log_test("Admin Login", True, "Successfully logged in as admin")
                        return True
                    else:
                        self.log_test("Admin Login", False, "Invalid user role or username in response", user)
                        return False
                else:
                    self.log_test("Admin Login", False, "Missing access_token or user in response", data)
                    return False
            else:
                self.log_test("Admin Login", False, f"HTTP {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Admin Login", False, f"Exception: {str(e)}")
            return False
    
    def test_admin_me_endpoint(self):
        """Test /auth/me endpoint with admin token"""
        if not self.admin_token:
            self.log_test("Admin Me Endpoint", False, "No admin token available")
            return False
            
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            response = requests.get(f"{BACKEND_URL}/auth/me", headers=headers)
            
            if response.status_code == 200:
                data = response.json()
                if data["username"] == DEFAULT_ADMIN_USERNAME and data["role"] == "super_admin":
                    self.log_test("Admin Me Endpoint", True, "Successfully retrieved admin user info")
                    return True
                else:
                    self.log_test("Admin Me Endpoint", False, "Invalid user data returned", data)
                    return False
            else:
                self.log_test("Admin Me Endpoint", False, f"HTTP {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Admin Me Endpoint", False, f"Exception: {str(e)}")
            return False
    
    def test_create_salesman_user(self):
        """Test creating a new salesman user"""
        if not self.admin_token:
            self.log_test("Create Salesman User", False, "No admin token available")
            return False
            
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            salesman_data = {
                "username": "john_salesman",
                "password": "salesman123",
                "role": "salesman",
                "full_name": "John Smith"
            }
            
            response = requests.post(f"{BACKEND_URL}/users", json=salesman_data, headers=headers)
            
            if response.status_code == 200:
                data = response.json()
                if data["username"] == salesman_data["username"] and data["role"] == "salesman":
                    self.salesman_id = data["id"]
                    self.log_test("Create Salesman User", True, f"Successfully created salesman user: {data['username']}")
                    return True
                else:
                    self.log_test("Create Salesman User", False, "Invalid user data in response", data)
                    return False
            else:
                self.log_test("Create Salesman User", False, f"HTTP {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Create Salesman User", False, f"Exception: {str(e)}")
            return False
    
    def test_salesman_login(self):
        """Test salesman login"""
        try:
            response = requests.post(f"{BACKEND_URL}/auth/login", json={
                "username": "john_salesman",
                "password": "salesman123"
            })
            
            if response.status_code == 200:
                data = response.json()
                if "access_token" in data and data["user"]["role"] == "salesman":
                    self.salesman_token = data["access_token"]
                    self.log_test("Salesman Login", True, "Successfully logged in as salesman")
                    return True
                else:
                    self.log_test("Salesman Login", False, "Invalid response data", data)
                    return False
            else:
                self.log_test("Salesman Login", False, f"HTTP {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Salesman Login", False, f"Exception: {str(e)}")
            return False
    
    def test_get_users_admin(self):
        """Test getting all users as admin"""
        if not self.admin_token:
            self.log_test("Get Users (Admin)", False, "No admin token available")
            return False
            
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            response = requests.get(f"{BACKEND_URL}/users", headers=headers)
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list) and len(data) >= 2:  # Should have admin + salesman
                    self.log_test("Get Users (Admin)", True, f"Successfully retrieved {len(data)} users")
                    return True
                else:
                    self.log_test("Get Users (Admin)", False, "Invalid users list", data)
                    return False
            else:
                self.log_test("Get Users (Admin)", False, f"HTTP {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Get Users (Admin)", False, f"Exception: {str(e)}")
            return False
    
    def test_create_shop_visit(self):
        """Test creating a shop visit as salesman"""
        if not self.salesman_token:
            self.log_test("Create Shop Visit", False, "No salesman token available")
            return False
            
        try:
            headers = {"Authorization": f"Bearer {self.salesman_token}"}
            
            # Create a simple base64 encoded image (1x1 pixel PNG)
            sample_image = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg=="
            
            visit_data = {
                "shop_name": "Mumbai Electronics Store",
                "owner_contact": "+91-9876543210",
                "owner_name": "Rajesh Kumar",
                "location": {
                    "latitude": 19.0760,
                    "longitude": 72.8777,
                    "address": "Andheri West, Mumbai, Maharashtra"
                },
                "shop_image": sample_image,
                "order_received": True,
                "order_amount": 15000.0,
                "quoted_price": 16000.0,
                "discount_given": 1000.0,
                "categories": ["Electronics", "Mobile Accessories"],
                "products_offered": ["Smartphones", "Headphones", "Chargers"],
                "competitor_info": "Local competitor offers 5% less price",
                "is_closed": False,
                "follow_up_date": (datetime.now() + timedelta(days=7)).isoformat(),
                "follow_up_notes": "Follow up for bulk order discussion"
            }
            
            response = requests.post(f"{BACKEND_URL}/shop-visits", json=visit_data, headers=headers)
            
            if response.status_code == 200:
                data = response.json()
                if data["shop_name"] == visit_data["shop_name"] and "salesman_id" in data:
                    self.log_test("Create Shop Visit", True, f"Successfully created shop visit for {data['shop_name']}")
                    return True
                else:
                    self.log_test("Create Shop Visit", False, "Invalid shop visit data", data)
                    return False
            else:
                self.log_test("Create Shop Visit", False, f"HTTP {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Create Shop Visit", False, f"Exception: {str(e)}")
            return False
    
    def test_get_shop_visits_salesman(self):
        """Test getting shop visits as salesman (should see only own visits)"""
        if not self.salesman_token:
            self.log_test("Get Shop Visits (Salesman)", False, "No salesman token available")
            return False
            
        try:
            headers = {"Authorization": f"Bearer {self.salesman_token}"}
            response = requests.get(f"{BACKEND_URL}/shop-visits", headers=headers)
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Get Shop Visits (Salesman)", True, f"Successfully retrieved {len(data)} shop visits")
                    return True
                else:
                    self.log_test("Get Shop Visits (Salesman)", False, "Invalid shop visits data", data)
                    return False
            else:
                self.log_test("Get Shop Visits (Salesman)", False, f"HTTP {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Get Shop Visits (Salesman)", False, f"Exception: {str(e)}")
            return False
    
    def test_get_shop_visits_admin(self):
        """Test getting shop visits as admin (should see all visits)"""
        if not self.admin_token:
            self.log_test("Get Shop Visits (Admin)", False, "No admin token available")
            return False
            
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            response = requests.get(f"{BACKEND_URL}/shop-visits", headers=headers)
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Get Shop Visits (Admin)", True, f"Successfully retrieved {len(data)} shop visits as admin")
                    return True
                else:
                    self.log_test("Get Shop Visits (Admin)", False, "Invalid shop visits data", data)
                    return False
            else:
                self.log_test("Get Shop Visits (Admin)", False, f"HTTP {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Get Shop Visits (Admin)", False, f"Exception: {str(e)}")
            return False
    
    def test_set_discount_limit(self):
        """Test setting discount limit for salesman"""
        if not self.admin_token or not self.salesman_id:
            self.log_test("Set Discount Limit", False, "No admin token or salesman ID available")
            return False
            
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            limit_data = {
                "salesman_id": self.salesman_id,
                "max_discount_percentage": 15.0
            }
            
            response = requests.post(f"{BACKEND_URL}/discount-limits", json=limit_data, headers=headers)
            
            if response.status_code == 200:
                data = response.json()
                if data["salesman_id"] == self.salesman_id and data["max_discount_percentage"] == 15.0:
                    self.log_test("Set Discount Limit", True, f"Successfully set discount limit to {data['max_discount_percentage']}%")
                    return True
                else:
                    self.log_test("Set Discount Limit", False, "Invalid discount limit data", data)
                    return False
            else:
                self.log_test("Set Discount Limit", False, f"HTTP {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Set Discount Limit", False, f"Exception: {str(e)}")
            return False
    
    def test_get_discount_limits(self):
        """Test getting all discount limits as admin"""
        if not self.admin_token:
            self.log_test("Get Discount Limits", False, "No admin token available")
            return False
            
        try:
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            response = requests.get(f"{BACKEND_URL}/discount-limits", headers=headers)
            
            if response.status_code == 200:
                data = response.json()
                if isinstance(data, list):
                    self.log_test("Get Discount Limits", True, f"Successfully retrieved {len(data)} discount limits")
                    return True
                else:
                    self.log_test("Get Discount Limits", False, "Invalid discount limits data", data)
                    return False
            else:
                self.log_test("Get Discount Limits", False, f"HTTP {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Get Discount Limits", False, f"Exception: {str(e)}")
            return False
    
    def test_authorization_salesman_cannot_access_admin_endpoints(self):
        """Test that salesman cannot access admin-only endpoints"""
        if not self.salesman_token:
            self.log_test("Authorization Test", False, "No salesman token available")
            return False
            
        try:
            headers = {"Authorization": f"Bearer {self.salesman_token}"}
            
            # Test accessing users endpoint (admin only)
            response = requests.get(f"{BACKEND_URL}/users", headers=headers)
            
            if response.status_code == 403:
                self.log_test("Authorization Test", True, "Salesman correctly denied access to admin endpoints")
                return True
            else:
                self.log_test("Authorization Test", False, f"Expected 403, got {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Authorization Test", False, f"Exception: {str(e)}")
            return False
    
    def test_invalid_login(self):
        """Test login with invalid credentials"""
        try:
            response = requests.post(f"{BACKEND_URL}/auth/login", json={
                "username": "invalid_user",
                "password": "wrong_password"
            })
            
            if response.status_code == 401:
                self.log_test("Invalid Login Test", True, "Invalid credentials correctly rejected")
                return True
            else:
                self.log_test("Invalid Login Test", False, f"Expected 401, got {response.status_code}", response.text)
                return False
        except Exception as e:
            self.log_test("Invalid Login Test", False, f"Exception: {str(e)}")
            return False
    
    def run_all_tests(self):
        """Run all backend API tests"""
        print("=" * 60)
        print("FIELD FORCE BUSINESS APP - BACKEND API TESTS")
        print("=" * 60)
        print(f"Testing backend at: {BACKEND_URL}")
        print()
        
        # Authentication Tests
        print("🔐 AUTHENTICATION TESTS")
        print("-" * 30)
        self.test_admin_login()
        self.test_admin_me_endpoint()
        self.test_invalid_login()
        print()
        
        # User Management Tests
        print("👥 USER MANAGEMENT TESTS")
        print("-" * 30)
        self.test_create_salesman_user()
        self.test_salesman_login()
        self.test_get_users_admin()
        print()
        
        # Shop Visit Tests
        print("🏪 SHOP VISIT TESTS")
        print("-" * 30)
        self.test_create_shop_visit()
        self.test_get_shop_visits_salesman()
        self.test_get_shop_visits_admin()
        print()
        
        # Discount Management Tests
        print("💰 DISCOUNT MANAGEMENT TESTS")
        print("-" * 30)
        self.test_set_discount_limit()
        self.test_get_discount_limits()
        print()
        
        # Authorization Tests
        print("🔒 AUTHORIZATION TESTS")
        print("-" * 30)
        self.test_authorization_salesman_cannot_access_admin_endpoints()
        print()
        
        # Summary
        print("=" * 60)
        print("TEST SUMMARY")
        print("=" * 60)
        
        passed = sum(1 for result in self.test_results if result["success"])
        failed = len(self.test_results) - passed
        
        print(f"Total Tests: {len(self.test_results)}")
        print(f"Passed: {passed}")
        print(f"Failed: {failed}")
        print(f"Success Rate: {(passed/len(self.test_results)*100):.1f}%")
        
        if failed > 0:
            print("\nFAILED TESTS:")
            for result in self.test_results:
                if not result["success"]:
                    print(f"❌ {result['test']}: {result['message']}")
        
        return failed == 0

if __name__ == "__main__":
    tester = FieldForceAPITester()
    success = tester.run_all_tests()
    
    if success:
        print("\n🎉 All tests passed! Backend APIs are working correctly.")
    else:
        print("\n⚠️  Some tests failed. Please check the issues above.")