#!/bin/bash

###############################################################################
# Test with Real Jira Webhook Payload
# Tests with the actual webhook data from ITH-302412
###############################################################################

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║       Test with Real Jira Webhook (ITH-302412)           ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Webhook endpoint
WEBHOOK_URL="https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook"

echo -e "${YELLOW}Testing webhook endpoint:${NC}"
echo "$WEBHOOK_URL"
echo ""

# Test with exact real webhook payload
echo -e "${BLUE}Real Webhook Payload from Jira (ITH-302412)${NC}"
echo "----------------------------------------"

RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "ITH-302412",
    "recEmail": "a.arakelyan.y@digitain.com",
    "receptionist_name": "Ani Arakelyan Yeghish",
    "empName": "Ashot",
    "empSurname": "Mkrtchyan",
    "empFatherName": "Armen",
    "empFirstWorkingDay": "2025-11-04T08:00:00.0+0400",
    "empLowest": "Change and Release Management Team",
    "empCompany": "Digitain",
    "empDirectorate": "Customer Care and Service Management / Հաճախորդների Սպասարկման և Ծառայությունների Կառավարման Տնօրինություն ",
    "empPhoneNumber": "099711971",
    "type": "New_Employee",
    "empEmail": "ashot.mkrtchyan.a@digitain.com",
    "empPosition": "Intern",
    "empGender": "Male"
  }')

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)

echo ""
if [ "$HTTP_CODE" = "200" ]; then
    echo -e "${GREEN}✅ SUCCESS${NC} - HTTP $HTTP_CODE"
    echo ""
    echo -e "${YELLOW}Response:${NC}"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
    echo ""

    # Parse response to show key details
    echo -e "${BLUE}Key Details:${NC}"
    echo "$BODY" | jq -r '"Ticket Key: \(.ticket_key)"' 2>/dev/null
    echo "$BODY" | jq -r '"Employee: \(.employee_data.name) \(.employee_data.surname)"' 2>/dev/null
    echo "$BODY" | jq -r '"Position: \(.employee_data.position)"' 2>/dev/null
    echo "$BODY" | jq -r '"Email: \(.employee_data.email)"' 2>/dev/null
    echo "$BODY" | jq -r '"Gender: \(.employee_data.gender)"' 2>/dev/null
    echo "$BODY" | jq -r '"Company: \(.employee_data.company)"' 2>/dev/null
    echo "$BODY" | jq -r '"Directorate: \(.employee_data.directorate)"' 2>/dev/null
    echo "$BODY" | jq -r '"First Working Day: \(.employee_data.first_working_day)"' 2>/dev/null
    echo "$BODY" | jq -r '"Employee Found: \(.employee_found)"' 2>/dev/null
    echo "$BODY" | jq -r '"Receptionist: \(.receptionist)"' 2>/dev/null
else
    echo -e "${RED}❌ FAILED${NC} - HTTP $HTTP_CODE"
    echo ""
    echo -e "${YELLOW}Response:${NC}"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
    echo ""

    # Show error details if available
    echo -e "${RED}Error Details:${NC}"
    echo "$BODY" | jq -r '.error' 2>/dev/null
    echo "$BODY" | jq -r '.details' 2>/dev/null
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Verification query
echo -e "${BLUE}Database Verification Query${NC}"
echo "----------------------------------------"
echo "Run this query in Supabase SQL Editor to verify the ticket:"
echo ""
echo -e "${YELLOW}SELECT${NC}"
echo "  ticket_key,"
echo "  summary,"
echo "  employee_name,"
echo "  employee_email,"
echo "  custom_fields->>'empGender' as gender,"
echo "  custom_fields->>'empDirectorate' as directorate,"
echo "  custom_fields->>'empPosition' as position,"
echo "  custom_fields->>'empFirstWorkingDay' as first_working_day,"
echo "  created_at"
echo "FROM jira_tickets"
echo "WHERE ticket_key = 'ITH-302412'"
echo "ORDER BY created_at DESC"
echo "LIMIT 1;"
echo ""

echo -e "${BLUE}Webhook Logs Query${NC}"
echo "----------------------------------------"
echo "Check webhook logs with:"
echo ""
echo -e "${YELLOW}SELECT${NC}"
echo "  payload->>'ticketKey' as ticket_key,"
echo "  status,"
echo "  error_message,"
echo "  created_at"
echo "FROM webhook_logs"
echo "WHERE payload->>'ticketKey' = 'ITH-302412'"
echo "ORDER BY created_at DESC;"
echo ""

echo -e "${GREEN}Test complete!${NC}"
