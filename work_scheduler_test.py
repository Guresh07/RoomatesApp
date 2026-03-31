#!/usr/bin/env python3
"""
Test Work Scheduler functionality as specified in review request
"""

import requests
import json
from datetime import datetime

# Configuration
BASE_URL = "https://group-finance-hub-8.preview.emergentagent.com/api"
DEMO_EMAIL = "alice@demo.com"
DEMO_PASSWORD = "demo123"
DEMO_GROUP_ID = "a322414e-7bfe-4513-b97b-95e994123132"

def log(message):
    timestamp = datetime.now().strftime("%H:%M:%S")
    print(f"[{timestamp}] {message}")

def test_work_scheduler():
    """Test Work Scheduler endpoints"""
    
    # Login first
    log("=== Testing Work Scheduler ===")
    log("Login as alice@demo.com...")
    
    login_data = {"email": DEMO_EMAIL, "password": DEMO_PASSWORD}
    response = requests.post(f"{BASE_URL}/auth/login", json=login_data)
    if response.status_code != 200:
        log(f"❌ Login failed: {response.text}")
        return False
        
    token = response.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}", "Content-Type": "application/json"}
    log("✅ Login successful")
    
    # 1. Create work/chore
    log("1. Create work/chore...")
    work_data = {
        "name": "Test Chore - Kitchen Cleaning",
        "work_type": "CUSTOM",
        "group_id": DEMO_GROUP_ID
    }
    
    response = requests.post(f"{BASE_URL}/works", json=work_data, headers=headers)
    if response.status_code != 201:
        log(f"❌ Create work failed: {response.text}")
        return False
    
    work = response.json()
    work_id = work["id"]
    log(f"✅ Work created: {work['name']} (ID: {work_id})")
    
    # 2. Get all works for group
    log("2. Get all works for group...")
    response = requests.get(f"{BASE_URL}/works?group_id={DEMO_GROUP_ID}", headers=headers)
    if response.status_code != 200:
        log(f"❌ Get works failed: {response.text}")
        return False
    
    works = response.json()
    log(f"✅ Retrieved {len(works)} works for group")
    for work in works:
        log(f"  - {work['name']} ({work['work_type']})")
    
    # 3. Assign works
    log("3. Assign works...")
    response = requests.post(f"{BASE_URL}/works/assign?group_id={DEMO_GROUP_ID}", headers=headers)
    if response.status_code != 200:
        log(f"❌ Assign works failed: {response.text}")
        return False
    
    assignments = response.json()
    log(f"✅ Works assigned: {len(assignments)} assignments created")
    
    # 4. Get today's assignments
    log("4. Get today's assignments...")
    response = requests.get(f"{BASE_URL}/works/assignments/today?group_id={DEMO_GROUP_ID}", headers=headers)
    if response.status_code != 200:
        log(f"❌ Get today's assignments failed: {response.text}")
        return False
    
    today_assignments = response.json()
    log(f"✅ Today's assignments: {len(today_assignments)} assignments")
    
    # 5. Complete assignment (if any exist)
    if today_assignments:
        assignment_id = today_assignments[0]["id"]
        log(f"5. Complete assignment {assignment_id}...")
        response = requests.put(f"{BASE_URL}/works/assignments/{assignment_id}/complete", headers=headers)
        if response.status_code != 200:
            log(f"❌ Complete assignment failed: {response.text}")
            return False
        
        completed_assignment = response.json()
        log(f"✅ Assignment completed: {completed_assignment['work_name']}")
    else:
        log("5. No assignments to complete today")
    
    log("🎉 Work Scheduler tests passed!")
    return True

if __name__ == "__main__":
    success = test_work_scheduler()
    if not success:
        exit(1)