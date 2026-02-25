#!/bin/bash

###############################################################################
# Jira Webhook Test Script
# Tests the Supabase Edge Function with your exact webhook payload structure
###############################################################################

# Colors for output
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║          Jira Webhook Integration Test Script            ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""

# Webhook endpoint
WEBHOOK_URL="https://fbxpnvaughtzrdnhybdy.supabase.co/functions/v1/jira-webhook"

echo -e "${YELLOW}Testing webhook endpoint:${NC}"
echo "$WEBHOOK_URL"
echo ""

# Test 1: Complete payload (New Employee)
echo -e "${BLUE}Test 1: New Employee Request (Complete Payload)${NC}"
echo "----------------------------------------"

RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "TEST-NEW-001",
    "recEmail": "receptionist@digitain.com",
    "receptionist_name": "Jane Smith",
    "empName": "John",
    "empSurname": "Doe",
    "empFatherName": "Michael",
    "empFirstWorkingDay": "2025-11-01",
    "empLowest": "Engineering Team",
    "empDirectorate": "Technology",
    "empCompany": "Digitain",
    "empPhoneNumber": "+1234567890",
    "type": "New_Employee",
    "empEmail": "john.doe@digitain.com",
    "empPosition": "Software Engineer",
    "empGender": "Male"
  }')

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)

if [ "$HTTP_CODE" = "200" ]; then
    echo -e "${GREEN}✅ SUCCESS${NC} - HTTP $HTTP_CODE"
    echo "Response:"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
else
    echo -e "${RED}❌ FAILED${NC} - HTTP $HTTP_CODE"
    echo "Response:"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
fi

echo ""
echo ""

# Test 2: Minimal payload
echo -e "${BLUE}Test 2: Minimal Required Fields${NC}"
echo "----------------------------------------"

RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "TEST-MIN-002",
    "recEmail": "receptionist@digitain.com",
    "receptionist_name": "Jane Smith",
    "empName": "Jane",
    "empSurname": "Smith",
    "empFirstWorkingDay": "2025-11-15",
    "empCompany": "Digitain",
    "type": "New_Employee",
    "empEmail": "jane.smith@digitain.com",
    "empPosition": "Project Manager"
  }')

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)

if [ "$HTTP_CODE" = "200" ]; then
    echo -e "${GREEN}✅ SUCCESS${NC} - HTTP $HTTP_CODE"
    echo "Response:"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
else
    echo -e "${RED}❌ FAILED${NC} - HTTP $HTTP_CODE"
    echo "Response:"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
fi

echo ""
echo ""

# Test 3: Duplicate ticket (should return 200 but indicate duplicate)
echo -e "${BLUE}Test 3: Duplicate Ticket Detection${NC}"
echo "----------------------------------------"

RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "TEST-NEW-001",
    "recEmail": "receptionist@digitain.com",
    "receptionist_name": "Jane Smith",
    "empName": "John",
    "empSurname": "Doe",
    "empEmail": "john.doe@digitain.com",
    "empPosition": "Software Engineer",
    "type": "New_Employee",
    "empCompany": "Digitain",
    "empFirstWorkingDay": "2025-11-01"
  }')

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)

if [ "$HTTP_CODE" = "200" ]; then
    echo -e "${GREEN}✅ SUCCESS${NC} - HTTP $HTTP_CODE (Duplicate detected)"
    echo "Response:"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
else
    echo -e "${RED}❌ FAILED${NC} - HTTP $HTTP_CODE"
    echo "Response:"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
fi

echo ""
echo ""

# Test 4: Missing required field (should fail with 400)
echo -e "${BLUE}Test 4: Missing Required Field (Should Fail)${NC}"
echo "----------------------------------------"

RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "recEmail": "receptionist@digitain.com",
    "empName": "John",
    "empSurname": "Doe",
    "empEmail": "john.doe@digitain.com"
  }')

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)

if [ "$HTTP_CODE" = "400" ]; then
    echo -e "${GREEN}✅ EXPECTED FAILURE${NC} - HTTP $HTTP_CODE (Missing ticketKey)"
    echo "Response:"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
else
    echo -e "${YELLOW}⚠️  UNEXPECTED${NC} - HTTP $HTTP_CODE"
    echo "Response:"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
fi

echo ""
echo ""

# Test 5: Seat Change Request
echo -e "${BLUE}Test 5: Seat Change Request${NC}"
echo "----------------------------------------"

RESPONSE=$(curl -s -w "\n%{http_code}" -X POST "$WEBHOOK_URL" \
  -H "Content-Type: application/json" \
  -d '{
    "ticketKey": "TEST-SEAT-003",
    "recEmail": "receptionist@digitain.com",
    "receptionist_name": "Jane Smith",
    "empName": "John",
    "empSurname": "Doe",
    "empEmail": "john.doe@digitain.com",
    "empPosition": "Software Engineer",
    "type": "Seat_Change",
    "empCompany": "Digitain",
    "empFirstWorkingDay": "2025-11-01"
  }')

HTTP_CODE=$(echo "$RESPONSE" | tail -n1)
BODY=$(echo "$RESPONSE" | head -n-1)

if [ "$HTTP_CODE" = "200" ]; then
    echo -e "${GREEN}✅ SUCCESS${NC} - HTTP $HTTP_CODE"
    echo "Response:"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
else
    echo -e "${RED}❌ FAILED${NC} - HTTP $HTTP_CODE"
    echo "Response:"
    echo "$BODY" | jq '.' 2>/dev/null || echo "$BODY"
fi

echo ""
echo ""

# Summary
echo -e "${BLUE}╔════════════════════════════════════════════════════════════╗${NC}"
echo -e "${BLUE}║                      Test Summary                          ║${NC}"
echo -e "${BLUE}╚════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo -e "${YELLOW}Next Steps:${NC}"
echo "1. Check created tickets in Supabase:"
echo "   SELECT * FROM jira_tickets WHERE ticket_key LIKE 'TEST-%';"
echo ""
echo "2. Check webhook logs:"
echo "   SELECT * FROM webhook_logs ORDER BY created_at DESC LIMIT 5;"
echo ""
echo "3. View in DG Space Management System:"
echo "   Navigate to: Jira Queue section"
echo ""
echo "4. Clean up test data:"
echo "   DELETE FROM jira_tickets WHERE ticket_key LIKE 'TEST-%';"
echo "   DELETE FROM webhook_logs WHERE payload->>'ticketKey' LIKE 'TEST-%';"
echo ""
echo -e "${GREEN}Testing complete!${NC}"
