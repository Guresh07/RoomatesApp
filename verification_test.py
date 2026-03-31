#!/usr/bin/env python3
"""
Quick verification test using demo credentials as specified in review request
"""

import requests
import json
from datetime import datetime

# Configuration from review request
BASE_URL = "https://group-finance-hub-8.preview.emergentagent.com/api"
DEMO_EMAIL = "alice@demo.com"
DEMO_PASSWORD = "demo123"
DEMO_GROUP_ID = "a322414e-7bfe-4513-b97b-95e994123132"

def log(message):
    timestamp = datetime.now().strftime("%H:%M:%S")
    print(f"[{timestamp}] {message}")

def test_demo_flow():
    """Test the specific flow mentioned in review request"""
    
    # 1. Login as demo user
    log("=== Testing Demo Flow ===")
    log("1. Login as alice@demo.com...")
    
    login_data = {
        "email": DEMO_EMAIL,
        "password": DEMO_PASSWORD
    }
    
    response = requests.post(f"{BASE_URL}/auth/login", json=login_data)
    if response.status_code != 200:
        log(f"❌ Login failed: {response.text}")
        return False
        
    token = response.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    log("✅ Login successful")
    
    # 2. Get demo group details
    log("2. Get demo group details...")
    response = requests.get(f"{BASE_URL}/groups/{DEMO_GROUP_ID}", headers=headers)
    if response.status_code != 200:
        log(f"❌ Get group failed: {response.text}")
        return False
    
    group = response.json()
    log(f"✅ Group: {group['name']} (Budget: ${group['monthly_budget']}, Balance: ${group['current_balance']})")
    
    # 3. Create and approve expense
    log("3. Create test expense...")
    expense_data = {
        "group_id": DEMO_GROUP_ID,
        "amount": 25.0,
        "description": "Verification Test Expense",
        "category": "GROCERIES"
    }
    
    response = requests.post(f"{BASE_URL}/expenses", json=expense_data, headers=headers)
    if response.status_code != 201:
        log(f"❌ Create expense failed: {response.text}")
        return False
    
    expense = response.json()
    expense_id = expense["id"]
    log(f"✅ Expense created: {expense['description']} (${expense['amount']})")
    
    # 4. Approve the expense
    log("4. Approve expense...")
    review_data = {"status": "APPROVED"}
    response = requests.put(f"{BASE_URL}/expenses/{expense_id}/review", json=review_data, headers=headers)
    if response.status_code != 200:
        log(f"❌ Approve expense failed: {response.text}")
        return False
    
    log("✅ Expense approved")
    
    # 5. Check analytics
    log("5. Check analytics...")
    response = requests.get(f"{BASE_URL}/analytics/dashboard", headers=headers)
    if response.status_code != 200:
        log(f"❌ Dashboard analytics failed: {response.text}")
        return False
    
    stats = response.json()
    log(f"✅ Dashboard: {stats['total_groups']} groups, ${stats['total_expenses']} total expenses")
    
    # 6. Check group analytics
    response = requests.get(f"{BASE_URL}/analytics/groups/{DEMO_GROUP_ID}", headers=headers)
    if response.status_code != 200:
        log(f"❌ Group analytics failed: {response.text}")
        return False
    
    group_stats = response.json()
    log(f"✅ Group Analytics: ${group_stats['total_spent']} spent, ${group_stats['remaining_budget']} remaining")
    
    # 7. Check notifications
    log("6. Check notifications...")
    response = requests.get(f"{BASE_URL}/notifications", headers=headers)
    if response.status_code != 200:
        log(f"❌ Get notifications failed: {response.text}")
        return False
    
    notifications = response.json()
    log(f"✅ Notifications: {len(notifications)} total")
    
    log("🎉 All verification tests passed!")
    return True

if __name__ == "__main__":
    success = test_demo_flow()
    if not success:
        exit(1)