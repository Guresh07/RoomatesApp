#!/usr/bin/env python3
"""
Comprehensive Backend API Testing for RooMates Application
Tests all endpoints as specified in the review request
"""

import requests
import json
import sys
from datetime import datetime, timedelta
from typing import Dict, Any, Optional

# Configuration
BASE_URL = "https://group-finance-hub-8.preview.emergentagent.com/api"
HEADERS = {"Content-Type": "application/json"}

class RooMatesAPITester:
    def __init__(self):
        self.base_url = BASE_URL
        self.headers = HEADERS.copy()
        self.tokens = {}  # Store tokens for different users
        self.users = {}   # Store user data
        self.groups = {}  # Store group data
        self.expenses = {} # Store expense data
        self.notifications = {} # Store notification data
        
    def log(self, message: str, level: str = "INFO"):
        """Log messages with timestamp"""
        timestamp = datetime.now().strftime("%Y-%m-%d %H:%M:%S")
        print(f"[{timestamp}] {level}: {message}")
        
    def make_request(self, method: str, endpoint: str, data: Optional[Dict] = None, 
                    auth_token: Optional[str] = None) -> Dict[str, Any]:
        """Make HTTP request with error handling"""
        url = f"{self.base_url}{endpoint}"
        headers = self.headers.copy()
        
        if auth_token:
            headers["Authorization"] = f"Bearer {auth_token}"
            
        try:
            if method.upper() == "GET":
                response = requests.get(url, headers=headers, params=data)
            elif method.upper() == "POST":
                response = requests.post(url, headers=headers, json=data)
            elif method.upper() == "PUT":
                response = requests.put(url, headers=headers, json=data)
            elif method.upper() == "DELETE":
                response = requests.delete(url, headers=headers)
            else:
                raise ValueError(f"Unsupported HTTP method: {method}")
                
            result = {
                "status_code": response.status_code,
                "success": response.status_code < 400,
                "data": None,
                "error": None
            }
            
            try:
                result["data"] = response.json()
            except:
                result["data"] = response.text
                
            if not result["success"]:
                result["error"] = result["data"]
                
            return result
            
        except requests.exceptions.RequestException as e:
            return {
                "status_code": 0,
                "success": False,
                "data": None,
                "error": f"Request failed: {str(e)}"
            }
    
    def test_user_registration_and_authentication(self):
        """Test user registration and authentication endpoints"""
        self.log("=== Testing User Registration and Authentication ===")
        
        # Test User 1 Registration (Admin)
        self.log("Testing user registration for John Doe...")
        user1_data = {
            "name": "John Doe",
            "email": "john@example.com",
            "password": "password123",
            "phone": "+1234567890"
        }
        
        result = self.make_request("POST", "/auth/register", user1_data)
        if result["success"]:
            self.log("✅ User 1 registration successful")
            self.tokens["john"] = result["data"]["access_token"]
            self.users["john"] = result["data"]["user"]
            self.log(f"User ID: {self.users['john']['id']}")
        else:
            self.log(f"❌ User 1 registration failed: {result['error']}")
            return False
            
        # Test User 2 Registration (Member)
        self.log("Testing user registration for Jane Smith...")
        user2_data = {
            "name": "Jane Smith",
            "email": "jane@example.com", 
            "password": "password456",
            "phone": "+1234567891"
        }
        
        result = self.make_request("POST", "/auth/register", user2_data)
        if result["success"]:
            self.log("✅ User 2 registration successful")
            self.tokens["jane"] = result["data"]["access_token"]
            self.users["jane"] = result["data"]["user"]
            self.log(f"User ID: {self.users['jane']['id']}")
        else:
            self.log(f"❌ User 2 registration failed: {result['error']}")
            return False
            
        # Test Login for User 1
        self.log("Testing login for John Doe...")
        login_data = {
            "email": "john@example.com",
            "password": "password123"
        }
        
        result = self.make_request("POST", "/auth/login", login_data)
        if result["success"]:
            self.log("✅ User 1 login successful")
            # Update token in case it changed
            self.tokens["john"] = result["data"]["access_token"]
        else:
            self.log(f"❌ User 1 login failed: {result['error']}")
            return False
            
        # Test Login for User 2
        self.log("Testing login for Jane Smith...")
        login_data = {
            "email": "jane@example.com",
            "password": "password456"
        }
        
        result = self.make_request("POST", "/auth/login", login_data)
        if result["success"]:
            self.log("✅ User 2 login successful")
            self.tokens["jane"] = result["data"]["access_token"]
        else:
            self.log(f"❌ User 2 login failed: {result['error']}")
            return False
            
        # Test Get Current User Info for User 1
        self.log("Testing get current user info for John...")
        result = self.make_request("GET", "/auth/me", auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Get current user info successful for John")
            self.log(f"User info: {result['data']['name']} ({result['data']['email']})")
        else:
            self.log(f"❌ Get current user info failed for John: {result['error']}")
            return False
            
        # Test Get Current User Info for User 2
        self.log("Testing get current user info for Jane...")
        result = self.make_request("GET", "/auth/me", auth_token=self.tokens["jane"])
        if result["success"]:
            self.log("✅ Get current user info successful for Jane")
            self.log(f"User info: {result['data']['name']} ({result['data']['email']})")
        else:
            self.log(f"❌ Get current user info failed for Jane: {result['error']}")
            return False
            
        return True
    
    def test_group_management(self):
        """Test group management endpoints"""
        self.log("=== Testing Group Management ===")
        
        # Test Create Group (by John - will be admin)
        self.log("Testing group creation...")
        group_data = {
            "name": "Apartment 4B",
            "description": "Shared expenses for apartment 4B roommates",
            "monthly_budget": 1000.0,
            "currency": "USD"
        }
        
        result = self.make_request("POST", "/groups", group_data, auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Group creation successful")
            self.groups["apartment4b"] = result["data"]
            self.log(f"Group ID: {self.groups['apartment4b']['id']}")
            self.log(f"Admin ID: {self.groups['apartment4b']['admin_id']}")
        else:
            self.log(f"❌ Group creation failed: {result['error']}")
            return False
            
        group_id = self.groups["apartment4b"]["id"]
        
        # Test Get All Groups for User (John)
        self.log("Testing get all groups for John...")
        result = self.make_request("GET", "/groups", auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Get all groups successful for John")
            self.log(f"Number of groups: {len(result['data'])}")
            if len(result['data']) > 0:
                self.log(f"First group: {result['data'][0]['name']}")
        else:
            self.log(f"❌ Get all groups failed for John: {result['error']}")
            return False
            
        # Test Get Specific Group Details
        self.log("Testing get specific group details...")
        result = self.make_request("GET", f"/groups/{group_id}", auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Get specific group details successful")
            self.log(f"Group name: {result['data']['name']}")
            self.log(f"Budget: ${result['data']['monthly_budget']}")
            self.log(f"Current balance: ${result['data']['current_balance']}")
            self.log(f"Member count: {result['data']['member_count']}")
        else:
            self.log(f"❌ Get specific group details failed: {result['error']}")
            return False
            
        # Test Update Group
        self.log("Testing group update...")
        update_data = {
            "description": "Updated description for apartment 4B roommates",
            "monthly_budget": 1200.0
        }
        
        result = self.make_request("PUT", f"/groups/{group_id}", update_data, auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Group update successful")
            self.log(f"Updated budget: ${result['data']['monthly_budget']}")
            self.log(f"Updated description: {result['data']['description']}")
        else:
            self.log(f"❌ Group update failed: {result['error']}")
            return False
            
        # Test Jane joining the group
        self.log("Testing Jane joining the group...")
        result = self.make_request("POST", f"/groups/{group_id}/join", auth_token=self.tokens["jane"])
        if result["success"]:
            self.log("✅ Jane joined group successfully")
            self.log(f"Jane's role in group: {result['data']['role']}")
        else:
            self.log(f"❌ Jane joining group failed: {result['error']}")
            return False
            
        return True
    
    def test_expense_management(self):
        """Test expense management endpoints"""
        self.log("=== Testing Expense Management ===")
        
        group_id = self.groups["apartment4b"]["id"]
        
        # Test Create Expense (by Jane)
        self.log("Testing expense creation by Jane...")
        expense_data = {
            "group_id": group_id,
            "amount": 50.0,
            "description": "Weekly groceries from Whole Foods",
            "category": "GROCERIES"
        }
        
        result = self.make_request("POST", "/expenses", expense_data, auth_token=self.tokens["jane"])
        if result["success"]:
            self.log("✅ Expense creation successful")
            self.expenses["groceries"] = result["data"]
            self.log(f"Expense ID: {self.expenses['groceries']['id']}")
            self.log(f"Status: {self.expenses['groceries']['status']}")
        else:
            self.log(f"❌ Expense creation failed: {result['error']}")
            return False
            
        # Create another expense (by John)
        self.log("Testing expense creation by John...")
        expense_data2 = {
            "group_id": group_id,
            "amount": 75.0,
            "description": "Internet bill for the month",
            "category": "INTERNET"
        }
        
        result = self.make_request("POST", "/expenses", expense_data2, auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Second expense creation successful")
            self.expenses["internet"] = result["data"]
            self.log(f"Expense ID: {self.expenses['internet']['id']}")
        else:
            self.log(f"❌ Second expense creation failed: {result['error']}")
            return False
            
        # Test Get All Expenses
        self.log("Testing get all expenses...")
        result = self.make_request("GET", "/expenses", auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Get all expenses successful")
            self.log(f"Number of expenses: {len(result['data'])}")
            for expense in result['data']:
                self.log(f"  - {expense['description']}: ${expense['amount']} ({expense['status']})")
        else:
            self.log(f"❌ Get all expenses failed: {result['error']}")
            return False
            
        # Test Get Expenses Filtered by Group
        self.log("Testing get expenses filtered by group...")
        result = self.make_request("GET", f"/expenses?group_id={group_id}", auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Get expenses by group successful")
            self.log(f"Number of expenses in group: {len(result['data'])}")
        else:
            self.log(f"❌ Get expenses by group failed: {result['error']}")
            return False
            
        # Test Review/Approve Expense (by John as admin)
        expense_id = self.expenses["groceries"]["id"]
        self.log("Testing expense approval...")
        review_data = {
            "status": "APPROVED"
        }
        
        result = self.make_request("PUT", f"/expenses/{expense_id}/review", review_data, auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Expense approval successful")
            self.log(f"Expense status: {result['data']['status']}")
            self.log(f"Reviewed by: {result['data']['reviewed_by']}")
        else:
            self.log(f"❌ Expense approval failed: {result['error']}")
            return False
            
        # Test Review/Reject Second Expense
        expense_id2 = self.expenses["internet"]["id"]
        self.log("Testing expense rejection...")
        review_data2 = {
            "status": "REJECTED",
            "rejection_reason": "Need receipt for verification"
        }
        
        result = self.make_request("PUT", f"/expenses/{expense_id2}/review", review_data2, auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Expense rejection successful")
            self.log(f"Expense status: {result['data']['status']}")
            self.log(f"Rejection reason: {result['data']['rejection_reason']}")
        else:
            self.log(f"❌ Expense rejection failed: {result['error']}")
            return False
            
        return True
    
    def test_analytics(self):
        """Test analytics endpoints"""
        self.log("=== Testing Analytics ===")
        
        # Test Dashboard Stats
        self.log("Testing dashboard stats...")
        result = self.make_request("GET", "/analytics/dashboard", auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Dashboard stats successful")
            stats = result["data"]
            self.log(f"Total groups: {stats['total_groups']}")
            self.log(f"Total expenses: ${stats['total_expenses']}")
            self.log(f"Pending approvals: {stats['pending_approvals']}")
            self.log(f"Active groups: {stats['active_groups']}")
        else:
            self.log(f"❌ Dashboard stats failed: {result['error']}")
            return False
            
        # Test Group-Specific Analytics
        group_id = self.groups["apartment4b"]["id"]
        self.log("Testing group-specific analytics...")
        result = self.make_request("GET", f"/analytics/groups/{group_id}", auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Group analytics successful")
            stats = result["data"]
            self.log(f"Total spent: ${stats['total_spent']}")
            self.log(f"Remaining budget: ${stats['remaining_budget']}")
            self.log(f"Total expenses: {stats['total_expenses']}")
            self.log(f"Pending expenses: {stats['pending_expenses']}")
            self.log(f"Approved expenses: {stats['approved_expenses']}")
            self.log(f"Category breakdown: {stats['category_breakdown']}")
            self.log(f"Member spending: {len(stats['member_spending'])} members")
            self.log(f"Daily spending entries: {len(stats['daily_spending'])}")
        else:
            self.log(f"❌ Group analytics failed: {result['error']}")
            return False
            
        return True
    
    def test_notifications(self):
        """Test notification endpoints"""
        self.log("=== Testing Notifications ===")
        
        # Test Get Notifications for John (admin - should have expense submission notifications)
        self.log("Testing get notifications for John...")
        result = self.make_request("GET", "/notifications", auth_token=self.tokens["john"])
        if result["success"]:
            self.log("✅ Get notifications successful for John")
            notifications = result["data"]
            self.log(f"Number of notifications: {len(notifications)}")
            for notif in notifications:
                self.log(f"  - {notif['title']}: {notif['message']} (Read: {notif['is_read']})")
                if not notif['is_read']:
                    self.notifications[notif['id']] = notif
        else:
            self.log(f"❌ Get notifications failed for John: {result['error']}")
            return False
            
        # Test Get Notifications for Jane (member - should have expense review notifications)
        self.log("Testing get notifications for Jane...")
        result = self.make_request("GET", "/notifications", auth_token=self.tokens["jane"])
        if result["success"]:
            self.log("✅ Get notifications successful for Jane")
            notifications = result["data"]
            self.log(f"Number of notifications: {len(notifications)}")
            for notif in notifications:
                self.log(f"  - {notif['title']}: {notif['message']} (Read: {notif['is_read']})")
                if not notif['is_read']:
                    self.notifications[notif['id']] = notif
        else:
            self.log(f"❌ Get notifications failed for Jane: {result['error']}")
            return False
            
        # Test Mark Notification as Read
        if self.notifications:
            notification_id = list(self.notifications.keys())[0]
            self.log(f"Testing mark notification as read: {notification_id}")
            result = self.make_request("PUT", f"/notifications/{notification_id}/read", auth_token=self.tokens["john"])
            if result["success"]:
                self.log("✅ Mark notification as read successful")
                self.log(f"Notification is now read: {result['data']['is_read']}")
            else:
                self.log(f"❌ Mark notification as read failed: {result['error']}")
                return False
        else:
            self.log("⚠️ No unread notifications found to test mark as read")
            
        return True
    
    def run_all_tests(self):
        """Run all test suites"""
        self.log("Starting comprehensive RooMates API testing...")
        self.log(f"Base URL: {self.base_url}")
        
        test_results = {
            "auth": False,
            "groups": False,
            "expenses": False,
            "analytics": False,
            "notifications": False
        }
        
        # Run tests in sequence
        try:
            test_results["auth"] = self.test_user_registration_and_authentication()
            if test_results["auth"]:
                test_results["groups"] = self.test_group_management()
                if test_results["groups"]:
                    test_results["expenses"] = self.test_expense_management()
                    test_results["analytics"] = self.test_analytics()
                    test_results["notifications"] = self.test_notifications()
        except Exception as e:
            self.log(f"❌ Test execution failed with exception: {str(e)}", "ERROR")
            
        # Summary
        self.log("=== TEST SUMMARY ===")
        total_tests = len(test_results)
        passed_tests = sum(1 for result in test_results.values() if result)
        
        for test_name, result in test_results.items():
            status = "✅ PASSED" if result else "❌ FAILED"
            self.log(f"{test_name.upper()}: {status}")
            
        self.log(f"Overall: {passed_tests}/{total_tests} test suites passed")
        
        if passed_tests == total_tests:
            self.log("🎉 All tests passed successfully!")
            return True
        else:
            self.log("⚠️ Some tests failed. Check logs above for details.")
            return False

if __name__ == "__main__":
    tester = RooMatesAPITester()
    success = tester.run_all_tests()
    sys.exit(0 if success else 1)