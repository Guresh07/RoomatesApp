"""
Demo Data Seeder for RooMates Application
Creates a demo group with multiple members, expenses, and work assignments
"""

import asyncio
from motor.motor_asyncio import AsyncIOMotorClient
from passlib.context import CryptContext
import uuid
from datetime import datetime, timedelta
import os
from dotenv import load_dotenv
from pathlib import Path

# Load environment
ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'roomates_db')]

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

async def seed_demo_data():
    print("🌱 Starting demo data seeding...")
    
    # Check if demo data already exists
    existing_demo = await db.groups.find_one({"name": "Demo Apartment - Oakwood"})
    if existing_demo:
        print("⚠️  Demo data already exists. Skipping...")
        return
    
    # Create 5 demo users
    users = [
        {"name": "Alice Johnson", "email": "alice@demo.com", "password": "demo123", "role": "GROUP_ADMIN"},
        {"name": "Bob Smith", "email": "bob@demo.com", "password": "demo123", "role": "MEMBER"},
        {"name": "Charlie Brown", "email": "charlie@demo.com", "password": "demo123", "role": "MEMBER"},
        {"name": "Diana Prince", "email": "diana@demo.com", "password": "demo123", "role": "MEMBER"},
        {"name": "Eve Davis", "email": "eve@demo.com", "password": "demo123", "role": "MEMBER"},
    ]
    
    created_users = []
    print("\n👥 Creating demo users...")
    for user_data in users:
        user_id = str(uuid.uuid4())
        user_dict = {
            "id": user_id,
            "name": user_data["name"],
            "email": user_data["email"],
            "password_hash": pwd_context.hash(user_data["password"]),
            "phone": None,
            "role": user_data["role"],
            "profile_image": None,
            "email_verified": True,
            "created_at": datetime.utcnow(),
            "last_active_at": datetime.utcnow()
        }
        await db.users.insert_one(user_dict)
        created_users.append(user_dict)
        print(f"✓ Created user: {user_data['name']} ({user_data['email']})")
    
    # Create demo group
    print("\n🏠 Creating demo group...")
    group_id = str(uuid.uuid4())
    admin_user = created_users[0]  # Alice is the admin
    
    group_dict = {
        "id": group_id,
        "name": "Demo Apartment - Oakwood",
        "description": "A beautiful 5-bedroom apartment in Oakwood. This is a demo group with sample data.",
        "admin_id": admin_user["id"],
        "monthly_budget": 2000.0,
        "current_balance": 1465.50,  # After some expenses
        "currency": "USD",
        "start_date": datetime.utcnow() - timedelta(days=30),
        "end_date": None,
        "is_active": True,
        "created_at": datetime.utcnow() - timedelta(days=30),
        "updated_at": datetime.utcnow()
    }
    await db.groups.insert_one(group_dict)
    print(f"✓ Created group: {group_dict['name']} (ID: {group_id})")
    
    # Add all users as group members
    print("\n👨‍👩‍👧‍👦 Adding group members...")
    for i, user in enumerate(created_users):
        member_dict = {
            "id": str(uuid.uuid4()),
            "user_id": user["id"],
            "group_id": group_id,
            "role": "GROUP_ADMIN" if i == 0 else "MEMBER",
            "joined_at": datetime.utcnow() - timedelta(days=30-i),
            "is_active": True,
            "total_expenses": 0.0
        }
        await db.group_members.insert_one(member_dict)
        print(f"✓ Added {user['name']} as {'ADMIN' if i == 0 else 'MEMBER'}")
    
    # Create demo expenses
    print("\n💰 Creating demo expenses...")
    expense_data = [
        {"user": created_users[0], "amount": 120.50, "desc": "Weekly groceries from Whole Foods", "category": "GROCERIES", "days_ago": 2, "status": "APPROVED"},
        {"user": created_users[1], "amount": 85.00, "desc": "Internet bill for March", "category": "INTERNET", "days_ago": 5, "status": "APPROVED"},
        {"user": created_users[2], "amount": 200.00, "desc": "Electricity and gas utility", "category": "UTILITIES", "days_ago": 7, "status": "APPROVED"},
        {"user": created_users[3], "amount": 45.00, "desc": "Cleaning supplies and detergent", "category": "CLEANING", "days_ago": 10, "status": "APPROVED"},
        {"user": created_users[4], "amount": 84.00, "desc": "Plumbing repair - kitchen sink", "category": "MAINTENANCE", "days_ago": 12, "status": "APPROVED"},
        {"user": created_users[1], "amount": 60.00, "desc": "Groceries and snacks", "category": "GROCERIES", "days_ago": 3, "status": "PENDING"},
        {"user": created_users[2], "amount": 30.00, "desc": "Movie night subscriptions", "category": "ENTERTAINMENT", "days_ago": 1, "status": "PENDING"},
    ]
    
    for exp in expense_data:
        expense_id = str(uuid.uuid4())
        expense_dict = {
            "id": expense_id,
            "group_id": group_id,
            "user_id": exp["user"]["id"],
            "amount": exp["amount"],
            "description": exp["desc"],
            "category": exp["category"],
            "date": datetime.utcnow() - timedelta(days=exp["days_ago"]),
            "status": exp["status"],
            "receipt_image": None,
            "submitted_at": datetime.utcnow() - timedelta(days=exp["days_ago"]),
            "reviewed_at": datetime.utcnow() - timedelta(days=exp["days_ago"]-1) if exp["status"] == "APPROVED" else None,
            "reviewed_by": admin_user["id"] if exp["status"] == "APPROVED" else None,
            "rejection_reason": None
        }
        await db.expenses.insert_one(expense_dict)
        
        # Update member total expenses for approved expenses
        if exp["status"] == "APPROVED":
            await db.group_members.update_one(
                {"user_id": exp["user"]["id"], "group_id": group_id},
                {"$inc": {"total_expenses": exp["amount"]}}
            )
        
        status_icon = "✓" if exp["status"] == "APPROVED" else "⏳"
        print(f"{status_icon} {exp['desc']} - ${exp['amount']} ({exp['status']})")
    
    # Create demo works (chores)
    print("\n🧹 Creating demo chores...")
    works = [
        {"name": "Utensils Cleaning", "type": "UTENSILS_CLEANING", "desc": "Wash all dishes and utensils"},
        {"name": "Floor Cleaning", "type": "FLOOR_CLEANING", "desc": "Mop and vacuum all floors"},
        {"name": "Bathroom Cleaning", "type": "CUSTOM", "desc": "Clean all bathrooms"},
    ]
    
    created_works = []
    for work in works:
        work_id = str(uuid.uuid4())
        work_dict = {
            "id": work_id,
            "name": work["name"],
            "work_type": work["type"],
            "description": work["desc"],
            "group_id": group_id,
            "created_by": admin_user["id"],
            "is_active": True,
            "created_at": datetime.utcnow()
        }
        await db.works.insert_one(work_dict)
        created_works.append(work_dict)
        print(f"✓ Created chore: {work['name']}")
    
    # Create work assignments for today
    print("\n📋 Creating today's work assignments...")
    today = datetime.utcnow().replace(hour=0, minute=0, second=0, microsecond=0)
    
    for i, work in enumerate(created_works):
        assigned_user = created_users[i % len(created_users)]
        assignment_dict = {
            "id": str(uuid.uuid4()),
            "work_id": work["id"],
            "user_id": assigned_user["id"],
            "group_id": group_id,
            "assigned_date": today,
            "status": "PENDING",
            "completed_at": None,
            "created_at": datetime.utcnow()
        }
        await db.work_assignments.insert_one(assignment_dict)
        print(f"✓ Assigned '{work['name']}' to {assigned_user['name']}")
    
    # Create some notifications
    print("\n🔔 Creating demo notifications...")
    for user in created_users[1:3]:  # Create notifications for Bob and Charlie
        notification_dict = {
            "id": str(uuid.uuid4()),
            "user_id": user["id"],
            "group_id": group_id,
            "type": "EXPENSE_APPROVED",
            "title": "Expense Approved",
            "message": "Your expense has been approved by Alice Johnson",
            "data": {},
            "is_read": False,
            "created_at": datetime.utcnow() - timedelta(hours=2)
        }
        await db.notifications.insert_one(notification_dict)
    
    print("\n✅ Demo data seeding completed successfully!")
    print("\n📝 Demo Credentials:")
    print("=" * 50)
    for user in users:
        print(f"  Email: {user['email']}")
        print(f"  Password: {user['password']}")
        print(f"  Role: {user['role']}")
        print("-" * 50)
    print(f"\n🏠 Demo Group ID: {group_id}")
    print(f"📊 Total Expenses: ${sum(e['amount'] for e in expense_data if e['status'] == 'APPROVED')}")
    print(f"💵 Remaining Budget: ${group_dict['current_balance']}")
    

if __name__ == "__main__":
    asyncio.run(seed_demo_data())
    print("\n🎉 All done! You can now login with any of the demo accounts.")
