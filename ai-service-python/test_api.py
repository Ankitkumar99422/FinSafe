from app.main import (
    AnalyzeRequest,
    ChatRequest,
    IntentRequest,
    analyze_purchase,
    app,
    chat_assistant,
    detect_intent,
    health,
)


def test_fastapi_endpoints():
    # Verify FastAPI routes are registered
    route_paths = {route.path for route in app.routes}
    for expected in ("/health", "/api/v1/intent", "/api/v1/analyze", "/api/v1/chat"):
        assert expected in route_paths, f"Missing route: {expected}"

    # 1. Health
    data = health()
    assert data["status"] == "UP"
    assert data["intentModelLoaded"] is True
    assert len(data["validatorRules"]) == 9

    # 2. Intent detection
    intent_data = detect_intent(IntentRequest(query="Can I buy a laptop for 80,000?"))
    assert intent_data.intent in ("check_purchase", "compare_payment")
    assert intent_data.amount == 80000.0
    assert "Laptop" in intent_data.item

    # 3. Safe purchase analysis
    analysis = analyze_purchase(
        AnalyzeRequest(
            query="Laptop worth 30000",
            item="Laptop",
            price=30000,
            currentBalance=95000,
            monthlyIncome=80000,
            monthlyExpenses=25000,
            monthlyEmi=5000,
            goals=[
                {
                    "goalName": "Emergency Fund",
                    "targetAmount": 120000,
                    "savedAmount": 60000,
                    "targetDate": "2027-06-01",
                    "priority": "HIGH",
                }
            ],
        )
    )
    assert analysis["finalRecommendation"] in ("Buy Now", "EMI", "Wait", "Not Recommended")
    assert analysis["validatorStatus"] in ("PASS", "MODIFY", "REJECT")
    assert len(analysis["paymentOptions"]) >= 2
    assert len(analysis["goalImpacts"]) == 1
    assert analysis["maxSafePurchase"] >= 0

    # 4. V1 reject non-positive price
    v1 = analyze_purchase(
        AnalyzeRequest(
            item="Invalid Item",
            price=-500,
            currentBalance=50000,
            monthlyIncome=60000,
            monthlyExpenses=20000,
            monthlyEmi=0,
        )
    )
    assert v1["validatorStatus"] == "REJECT"
    assert "V1_INPUT_SANITY" in v1["triggeredRules"]

    # 5. Chat assistant (balance + purchase)
    res1 = chat_assistant(
        ChatRequest(
            query="What is my balance?",
            currentBalance=45000,
            monthlyIncome=60000,
            monthlyExpenses=20000,
        )
    )
    assert "45,000" in res1["answer"]

    res2 = chat_assistant(
        ChatRequest(
            query="Can I buy a phone for 25k?",
            currentBalance=65000,
            monthlyIncome=75000,
            monthlyExpenses=25000,
        )
    )
    assert res2["decision"] is not None


if __name__ == "__main__":
    test_fastapi_endpoints()
    print("ALL FASTAPI TESTS PASSED")
