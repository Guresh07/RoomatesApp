import os
import smtplib
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from typing import Optional

# Email configuration
SMTP_SERVER = os.getenv("SMTP_SERVER", "smtp.gmail.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USERNAME = os.getenv("SMTP_USERNAME", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
FROM_EMAIL = os.getenv("FROM_EMAIL", "noreply@roomates.com")

def send_email(to_email: str, subject: str, body: str, html_body: Optional[str] = None) -> bool:
    """Send an email using SMTP"""
    try:
        # Create message
        msg = MIMEMultipart('alternative')
        msg['From'] = FROM_EMAIL
        msg['To'] = to_email
        msg['Subject'] = subject

        # Add plain text version
        text_part = MIMEText(body, 'plain')
        msg.attach(text_part)

        # Add HTML version if provided
        if html_body:
            html_part = MIMEText(html_body, 'html')
            msg.attach(html_part)

        # For development, just print the email
        if not SMTP_USERNAME or not SMTP_PASSWORD:
            print(f"\n{'='*50}")
            print(f"📧 EMAIL (Development Mode)")
            print(f"{'='*50}")
            print(f"To: {to_email}")
            print(f"Subject: {subject}")
            print(f"\n{body}")
            print(f"{'='*50}\n")
            return True

        # Send email in production
        with smtplib.SMTP(SMTP_SERVER, SMTP_PORT) as server:
            server.starttls()
            server.login(SMTP_USERNAME, SMTP_PASSWORD)
            server.send_message(msg)
        
        return True
    except Exception as e:
        print(f"Error sending email: {e}")
        return False


def send_group_invitation(
    to_email: str,
    inviter_name: str,
    group_name: str,
    group_id: str,
    app_url: str = "https://group-finance-hub-8.preview.emergentagent.com"
) -> bool:
    """Send group invitation email"""
    subject = f"{inviter_name} invited you to join {group_name} on RooMates"
    
    body = f"""
Hi there!

{inviter_name} has invited you to join the group "{group_name}" on RooMates - the expense management app for roommates.

To join this group, follow these steps:

1. Download the RooMates app or visit {app_url}
2. Register or login to your account
3. Go to the Groups tab
4. Click "Join Group" 
5. Enter the Group ID: {group_id}

Once you join, you'll be able to:
- Track shared expenses
- View group budget
- Submit and approve expenses
- View spending analytics

Looking forward to having you in the group!

Best regards,
The RooMates Team
"""

    html_body = f"""
<!DOCTYPE html>
<html>
<head>
    <style>
        body {{ font-family: Arial, sans-serif; line-height: 1.6; color: #333; }}
        .container {{ max-width: 600px; margin: 0 auto; padding: 20px; }}
        .header {{ background: linear-gradient(135deg, #6366f1 0%, #8b5cf6 100%); color: white; padding: 30px; text-align: center; border-radius: 8px 8px 0 0; }}
        .content {{ background: #ffffff; padding: 30px; border: 1px solid #e2e8f0; }}
        .group-id {{ background: #f8fafc; border: 2px dashed #6366f1; padding: 15px; text-align: center; font-size: 24px; font-weight: bold; color: #6366f1; margin: 20px 0; border-radius: 8px; }}
        .steps {{ background: #f8fafc; padding: 20px; border-radius: 8px; margin: 20px 0; }}
        .step {{ margin: 10px 0; padding-left: 30px; position: relative; }}
        .step:before {{ content: "✓"; position: absolute; left: 0; color: #10b981; font-weight: bold; }}
        .button {{ display: inline-block; background: #6366f1; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; margin: 20px 0; }}
        .footer {{ text-align: center; color: #64748b; font-size: 12px; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0; }}
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <h1>🏠 RooMates Invitation</h1>
        </div>
        <div class="content">
            <p>Hi there!</p>
            <p><strong>{inviter_name}</strong> has invited you to join the group <strong>"{group_name}"</strong> on RooMates.</p>
            
            <div class="group-id">
                Group ID: {group_id}
            </div>
            
            <div class="steps">
                <h3>How to Join:</h3>
                <div class="step">Visit {app_url} or download the RooMates app</div>
                <div class="step">Register or login to your account</div>
                <div class="step">Go to the Groups tab</div>
                <div class="step">Click "Join Group"</div>
                <div class="step">Enter the Group ID above</div>
            </div>
            
            <p><strong>What you'll be able to do:</strong></p>
            <ul>
                <li>Track shared expenses</li>
                <li>View group budget</li>
                <li>Submit and approve expenses</li>
                <li>View spending analytics</li>
                <li>Manage shared chores and tasks</li>
            </ul>
            
            <p>Looking forward to having you in the group!</p>
        </div>
        <div class="footer">
            <p>This email was sent by RooMates. If you didn't expect this invitation, you can safely ignore it.</p>
        </div>
    </div>
</body>
</html>
"""
    
    return send_email(to_email, subject, body, html_body)


def send_expense_notification(
    to_email: str,
    user_name: str,
    notification_type: str,
    expense_description: str,
    amount: float,
    group_name: str
) -> bool:
    """Send expense-related notification email"""
    subject_map = {
        "submitted": f"New expense submitted in {group_name}",
        "approved": f"Your expense was approved in {group_name}",
        "rejected": f"Your expense was rejected in {group_name}"
    }
    
    subject = subject_map.get(notification_type, "Expense Update")
    
    body = f"""
Hi {user_name},

Expense Update for {group_name}:

Description: {expense_description}
Amount: ${amount:.2f}
Status: {notification_type.upper()}

Login to RooMates to view details.

Best regards,
The RooMates Team
"""
    
    return send_email(to_email, subject, body)
