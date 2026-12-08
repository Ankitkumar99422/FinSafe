"use client";

import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ShieldCheck,
  LayoutDashboard,
  UsersRound,
  FileText,
  Target,
  Settings,
  CircleHelp,
  Search,
  Bell,
  ChevronDown,
  Wallet,
  Eye,
  EyeOff,
  ChartColumn,
  HeartPulse,
  CalendarDays,
  ArrowRight,
  Sparkles,
  Laptop,
  Smartphone,
  Plane,
  Bike,
  CheckCircle,
  Clock,
  Zap,
  User,
  TrendingDown,
  Info,
  ShoppingCart,
  Menu,
  X,
  LogOut,
  Plus,
  Trash2,
  Bot,
  AlertTriangle,
  Sun,
  Moon,
  Lock,
} from "lucide-react";
import { PieChart, Pie, Cell, Tooltip } from "recharts";
import { API_BASE_URL } from "@/lib/api";

// TYPES

type UserData = {
  name?: string;
  fullName?: string;
  email?: string;
};

type OnboardingData = {
  profile?: {
    age?: number;
    occupation?: string;
    employment?: string;
  };
  finances?: {
    monthlyIncome?: number;
    currentBalance?: number;
    monthlyExpenses?: number;
    monthlyEmi?: number;
  };
  goals?: string[];
  targetAmount?: number;
  targetTimeline?: string;
};

type GoalDetail = {
  id?: number;
  name: string;
  targetAmount: number;
  savedAmount: number;
  priority: string;
  targetDate?: string;
  status?: string;
};

type PaymentOption = {
  option: string;
  verdict: string;
  tenureMonths?: number;
  annualRatePercent?: number;
  monthlyPayment: number;
  totalCost: number;
  extraCost: number;
  balanceAfterBadCase: number;
};

type GoalImpact = {
  goalName: string;
  priority: string;
  status: string;
  remainingNeed?: number;
  extraMonthlyNeeded?: number;
  extensionDaysNeeded?: number | null;
};

type AnalyzeResult = {
  decisionId?: number;
  item: string;
  price: number;
  intent?: string;
  confidence?: number;
  finalRecommendation: string;
  candidateRecommendation?: string;
  validatorStatus: string;
  balanceBeforePurchase?: number;
  projectedBalanceTypical?: number;
  projectedBalanceBadCase?: number;
  maxSafePurchase?: number;
  forecastMethod?: string;
  analysisSource?: string;
  triggeredRules?: string[];
  reasons?: string[];
  paymentOptions?: PaymentOption[];
  goalImpacts?: GoalImpact[];
  explanation: string;
  isLocalPreview?: boolean;
};

type ChatAssistantResult = {
  intent: string;
  confidence: number;
  amount?: number | null;
  answer: string;
  engine?: string;
  decision?: AnalyzeResult | null;
};

type DecisionRecord = {
  id: number;
  itemName: string;
  purchaseAmount: number;
  paymentMethod: string;
  candidateRecommendation: string;
  finalRecommendation: string;
  validatorStatus: string;
  balanceBeforePurchase: number;
  projectedBalanceTypical?: number;
  projectedBalanceBadCase?: number;
  maxSafePurchase?: number;
  triggeredRules?: string;
  decisionReasons?: string;
  explanationText?: string;
  createdAt?: string;
};

type ExpenseRecord = {
  id?: number;
  category: string;
  amount: number;
  description?: string;
  expenseDate: string;
};

const navigation = [
  { name: "Dashboard", icon: LayoutDashboard, href: "#dashboard" },
  { name: "Analyze Purchase", icon: UsersRound, href: "#analyzer" },
  { name: "Financial History", icon: FileText, href: "#history" },
  { name: "Goals", icon: Target, href: "#goals" },
  { name: "Settings", icon: Settings, href: "#settings" },
  { name: "Help & Support", icon: CircleHelp, href: "#help" },
];

const suggestions = [
  { name: "Laptop", sample: "Laptop worth 80,000", icon: Laptop },
  { name: "Phone", sample: "Phone worth 25,000", icon: Smartphone },
  { name: "Vacation", sample: "Vacation worth 40,000", icon: Plane },
  { name: "Bike", sample: "Bike worth 1,20,000", icon: Bike },
];

const assistantPrompts = [
  "What is my balance?",
  "Upcoming EMIs and bills?",
  "How will 50,000 purchase affect my goals?",
];

const goalImages: Record<string, string> = {
  "Emergency Fund":
    "https://images.unsplash.com/photo-1579621970563-ebec7560ff3e?w=300",
  "Buy a Laptop":
    "https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=300",
  "Buy a Vehicle":
    "https://images.unsplash.com/photo-1492144534655-ae79c964c9d7?w=300",
  "Higher Education":
    "https://images.unsplash.com/photo-1523050854058-8df90110c9f1?w=300",
  Travel:
    "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=300",
  "Home Purchase":
    "https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?w=300",
  Retirement:
    "https://images.unsplash.com/photo-1470252649378-9c29740c9fa8?w=300",
  Other:
    "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=300",
};

const VALIDATOR_RULES_GUIDE = [
  { code: "V1", title: "Input Sanity", desc: "Rejects missing or non-positive purchase amounts." },
  { code: "V2", title: "Payment Affordability", desc: "Blocks Buy Now above calculated max safe capacity." },
  { code: "V3", title: "Forecast Uncertainty", desc: "Flags delayed salary or missing rent history before recommending spend." },
  { code: "V4", title: "Safety Buffer", desc: "Protects your ₹10,000 minimum emergency cash reserve under 25% stress." },
  { code: "V5", title: "Cash on Hand", desc: "Requires liquid bank balance to cover upfront Buy Now purchases." },
  { code: "V6", title: "New EMI Burden", desc: "Keeps single new EMI affordable relative to monthly income (<= 40%)." },
  { code: "V7", title: "Existing Obligations", desc: "Caps total EMIs + new EMI at <= 45% of monthly income." },
  { code: "V8", title: "Goal Protection", desc: "Prevents HIGH-priority savings goals from being delayed by purchases." },
  { code: "V9", title: "Audit Trail", desc: "Persists candidate verdict, final verdict, and rules to Supabase." },
];

// HELPERS

function formatCurrency(value: number) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(value || 0);
}

function getInitials(name: string) {
  return (
    name
      .trim()
      .split(/\s+/)
      .map((part) => part[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "U"
  );
}

function getGoalImage(goal: string) {
  return (
    goalImages[goal] ||
    "https://images.unsplash.com/photo-1481627834876-b7833e8f5570?w=300"
  );
}

function parseJsonStringArray(raw?: string): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function parsePurchaseInput(raw: string): { item: string; price: number } | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const match = trimmed.match(/(?:₹|rs\.?|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|lakhs?|lacs?)?\b/i);
  if (!match) return null;

  let price = parseFloat(match[1].replace(/,/g, ""));
  if (Number.isNaN(price) || price <= 0) return null;

  const unit = match[2]?.toLowerCase();
  if (unit === "k") {
    price *= 1000;
  } else if (unit) {
    price *= 100000;
  }

  const cleanedItem = trimmed
    .replace(match[0], " ")
    .replace(/\b(worth|for|of|costing|around|about|rs\.?|inr|can|i|buy|purchase)\b/gi, " ")
    .replace(/[₹?!.,]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  return {
    item: cleanedItem || "Planned Purchase",
    price: Math.round(price),
  };
}

function computeDemoFallbackAnalysis(
  item: string,
  price: number,
  balance: number,
  income: number,
  expenses: number,
  emi: number
): AnalyzeResult {
  const availableBalance = balance + income;
  const minSafetyBuffer = 10000;
  const badCaseExpenses = expenses * 1.25;
  const projectedTypical = availableBalance - expenses - emi;
  const projectedBadCase = availableBalance - badCaseExpenses - emi;
  const maxSafePurchase = Math.max(projectedBadCase - minSafetyBuffer, 0);

  const hasCash = availableBalance >= price;
  const bufferPreserved = projectedBadCase - price >= minSafetyBuffer;
  const sixMonthEmi = Math.round((price * 1.041) / 6);

  let candidate = "Not Recommended";
  if (hasCash && bufferPreserved) {
    candidate = "Buy Now";
  } else if (income > 0 && (emi + sixMonthEmi) / income <= 0.4 && projectedBadCase - sixMonthEmi >= minSafetyBuffer) {
    candidate = "EMI";
  } else if (projectedTypical - price >= minSafetyBuffer) {
    candidate = "Wait";
  }

  let finalRec = candidate;
  let validatorStatus = "PASS";
  const triggeredRules: string[] = [];
  const reasons: string[] = [];

  if (candidate === "Buy Now" && !hasCash) {
    finalRec = "Wait";
    validatorStatus = "MODIFY";
    triggeredRules.push("V5_CASH_ON_HAND");
    reasons.push(`Current balance (${formatCurrency(availableBalance)}) is insufficient for upfront purchase.`);
  } else if (candidate === "Buy Now" && !bufferPreserved) {
    finalRec = "Wait";
    validatorStatus = "MODIFY";
    triggeredRules.push("V4_SAFETY_BUFFER");
    reasons.push("Post-purchase balance in an adverse month falls below ₹10,000 minimum safety buffer.");
  }

  if (finalRec === "EMI" && income > 0 && (emi + sixMonthEmi) / income > 0.45) {
    finalRec = "Wait";
    validatorStatus = "MODIFY";
    triggeredRules.push("V7_EXISTING_OBLIGATIONS");
    reasons.push("New EMI will cause total debt obligations to exceed 45% of monthly income.");
  }

  let explanation = "";
  if (finalRec === "Buy Now") {
    explanation = `Recommendation: BUY NOW. After paying ${formatCurrency(price)}, your projected bad-case balance remains ${formatCurrency(projectedBadCase - price)}, above your ₹10,000 safety buffer.`;
  } else if (finalRec === "EMI") {
    explanation = `Recommendation: EMI. Upfront payment stresses liquidity, but a 6-month EMI of ~${formatCurrency(sixMonthEmi)} fits safely within your monthly income.`;
  } else if (finalRec === "Wait") {
    explanation = `Recommendation: WAIT. ${reasons.length ? reasons.join(" ") : "Saving a bit more before purchasing protects your buffer."}`;
  } else {
    explanation = "Recommendation: NOT RECOMMENDED. This purchase exceeds your safe financial capacity and risks a monthly deficit.";
  }

  const paymentOptions: PaymentOption[] = [
    {
      option: "buy_now",
      verdict: !hasCash
        ? "insufficient_cash"
        : bufferPreserved
          ? "affordable"
          : projectedTypical - price >= minSafetyBuffer
            ? "risky"
            : "not_affordable",
      monthlyPayment: 0,
      totalCost: price,
      extraCost: 0,
      balanceAfterBadCase: projectedBadCase - price,
    },
    {
      option: "emi",
      tenureMonths: 6,
      annualRatePercent: 14,
      monthlyPayment: sixMonthEmi,
      totalCost: sixMonthEmi * 6,
      extraCost: Math.max(0, sixMonthEmi * 6 - price),
      balanceAfterBadCase: projectedBadCase - sixMonthEmi,
      verdict:
        income <= 0 || sixMonthEmi / income > 0.4 || (emi + sixMonthEmi) / income > 0.45
          ? "high_dti"
          : projectedBadCase - sixMonthEmi >= minSafetyBuffer
            ? "affordable"
            : "not_affordable",
    },
  ];

  return {
    item,
    price,
    intent: "check_purchase",
    confidence: 0.92,
    finalRecommendation: finalRec,
    candidateRecommendation: candidate,
    validatorStatus,
    balanceBeforePurchase: availableBalance,
    projectedBalanceTypical: projectedTypical,
    projectedBalanceBadCase: projectedBadCase,
    maxSafePurchase,
    forecastMethod: "demo_profile_stress_25pct",
    analysisSource: "DEMO_PREVIEW",
    triggeredRules,
    reasons,
    paymentOptions,
    goalImpacts: [],
    explanation,
    isLocalPreview: true,
  };
}

// DASHBOARD

export default function Dashboard() {
  const router = useRouter();
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const notificationMenuRef = useRef<HTMLDivElement | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);

  const [purchase, setPurchase] = useState("");
  const [paymentMethod, setPaymentMethod] = useState<"AUTO" | "UPFRONT" | "EMI">("AUTO");
  const [analyzerMode, setAnalyzerMode] = useState<"analyze" | "ask">("analyze");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeResult, setAnalyzeResult] = useState<AnalyzeResult | null>(null);
  const [chatResult, setChatResult] = useState<ChatAssistantResult | null>(null);
  const [analyzeError, setAnalyzeError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showBalance, setShowBalance] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [user, setUser] = useState<UserData>({});
  const [onboarding, setOnboarding] = useState<OnboardingData>({});
  const [isLoaded, setIsLoaded] = useState(false);

  const [decisionsHistory, setDecisionsHistory] = useState<DecisionRecord[]>([]);
  const [expensesList, setExpensesList] = useState<ExpenseRecord[]>([]);
  const [selectedDecision, setSelectedDecision] = useState<DecisionRecord | null>(null);

  const [goalsModalOpen, setGoalsModalOpen] = useState(false);
  const [detailedGoals, setDetailedGoals] = useState<GoalDetail[]>([]);
  const [goalsLoading, setGoalsLoading] = useState(false);
  const [newGoalName, setNewGoalName] = useState("");
  const [newGoalTarget, setNewGoalTarget] = useState("");
  const [newGoalSaved, setNewGoalSaved] = useState("");
  const [newGoalDate, setNewGoalDate] = useState("");
  const [newGoalPriority, setNewGoalPriority] = useState("HIGH");
  const [goalSaving, setGoalSaving] = useState(false);
  const [goalError, setGoalError] = useState("");

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [expenseCategory, setExpenseCategory] = useState("Groceries");
  const [expenseAmount, setExpenseAmount] = useState("");
  const [expenseDesc, setExpenseDesc] = useState("");
  const [expenseDate, setExpenseDate] = useState("");
  const [expenseSaving, setExpenseSaving] = useState(false);
  const [expenseError, setExpenseError] = useState("");

  const [helpModalOpen, setHelpModalOpen] = useState(false);

  const [settingsModalOpen, setSettingsModalOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState<"account" | "appearance">("account");
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [accountSaving, setAccountSaving] = useState(false);
  const [accountError, setAccountError] = useState("");
  const [accountSuccess, setAccountSuccess] = useState("");
  const [accountForm, setAccountForm] = useState({
    fullName: "",
    email: "",
    currentPassword: "",
    newPassword: "",
    confirmPassword: "",
  });

  const [profileModalOpen, setProfileModalOpen] = useState(false);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileError, setProfileError] = useState("");
  const [profileSuccess, setProfileSuccess] = useState("");
  const [profileForm, setProfileForm] = useState({
    fullName: "",
    age: "",
    occupation: "",
    employmentStatus: "FULL_TIME",
    currentBalance: "",
    monthlyIncome: "",
    monthlyExpenses: "",
    monthlyEmi: "",
  });

  async function syncBackendCollections(token: string) {
    try {
      const [dashRes, decRes, expRes] = await Promise.all([
        fetch(`${API_BASE_URL}/api/dashboard`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE_URL}/api/decisions`, { headers: { Authorization: `Bearer ${token}` } }),
        fetch(`${API_BASE_URL}/api/expenses`, { headers: { Authorization: `Bearer ${token}` } }),
      ]);

      if (dashRes.ok) {
        const dashData = await dashRes.json();
        setUser((prev) => ({
          ...prev,
          name: dashData.fullName || prev?.name,
          email: dashData.email || prev?.email,
        }));
        const syncedGoals: GoalDetail[] = Array.isArray(dashData.goals)
          ? dashData.goals.map((g: any) => ({
              id: g.id,
              name: g.name,
              targetAmount: Number(g.targetAmount) || 0,
              savedAmount: Number(g.savedAmount) || 0,
              priority: g.priority || "HIGH",
              targetDate: g.targetDate || "",
              status: "IN_PROGRESS",
            }))
          : [];
        if (syncedGoals.length > 0) {
          setDetailedGoals(syncedGoals);
        }
        const summedTarget = syncedGoals.reduce((sum, g) => sum + g.targetAmount, 0);
        setOnboarding((prev) => ({
          ...prev,
          finances: {
            monthlyIncome: dashData.monthlyIncome,
            currentBalance: dashData.currentBalance,
            monthlyExpenses: dashData.monthlyExpenses,
            monthlyEmi: dashData.monthlyEmi,
          },
          goals: syncedGoals.length > 0 ? syncedGoals.map((g) => g.name) : prev?.goals || [],
          targetAmount: summedTarget > 0 ? summedTarget : prev?.targetAmount,
        }));
      }

      if (decRes.ok) {
        const decData = await decRes.json();
        if (Array.isArray(decData)) {
          setDecisionsHistory(decData);
        }
      }

      if (expRes.ok) {
        const expData = await expRes.json();
        if (Array.isArray(expData)) {
          setExpensesList(expData);
        }
      }
    } catch (err) {
      console.warn("Live backend sync error:", err);
    }
  }

  // LOAD SAVED USER DATA

  useEffect(() => {
    setExpenseDate(new Date().toISOString().split("T")[0]);
    try {
      const savedTheme = localStorage.getItem("finsafe_theme");
      if (savedTheme === "dark" || savedTheme === "light") {
        setTheme(savedTheme);
        document.documentElement.setAttribute("data-theme", savedTheme);
      } else {
        document.documentElement.setAttribute("data-theme", "light");
      }
      const savedUser = localStorage.getItem("finsafe_user");
      const savedOnboarding = localStorage.getItem("finsafe_onboarding");
      const savedExpenses = localStorage.getItem("finsafe_demo_expenses");

      if (savedUser) {
        setUser(JSON.parse(savedUser));
      }

      if (savedExpenses) {
        setExpensesList(JSON.parse(savedExpenses));
      }

      if (savedOnboarding) {
        const parsedOnb = JSON.parse(savedOnboarding);
        setOnboarding(parsedOnb);
        if (Array.isArray(parsedOnb.goals) && parsedOnb.goals.length > 0) {
          const perGoalTarget = Number(parsedOnb.targetAmount)
            ? Math.round(Number(parsedOnb.targetAmount) / parsedOnb.goals.length)
            : 0;
          setDetailedGoals(
            parsedOnb.goals.map((name: string) => ({
              name,
              targetAmount: perGoalTarget,
              savedAmount: 0,
              priority: "HIGH",
              status: "IN_PROGRESS",
            }))
          );
        }
      }

      const token = localStorage.getItem("finsafe_token");
      if (token) {
        syncBackendCollections(token);
      }
    } catch (error) {
      console.error("Unable to load FinSafe user data:", error);
    } finally {
      setIsLoaded(true);
    }
  }, []);

  useEffect(() => {
    function handleOutsideClick(e: MouseEvent) {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setProfileMenuOpen(false);
      }
      if (notificationMenuRef.current && !notificationMenuRef.current.contains(e.target as Node)) {
        setNotificationsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  function handleLogout() {
    localStorage.removeItem("finsafe_token");
    localStorage.removeItem("finsafe_user");
    localStorage.removeItem("finsafe_onboarding");
    localStorage.removeItem("finsafe_onboarding_completed");
    setProfileMenuOpen(false);
    router.push("/login");
  }

  // USER & FINANCIAL METRICS

  const userName = user.name || user.fullName || "User";
  const firstName = userName.trim().split(/\s+/)[0];
  const initials = getInitials(userName);

  const finances = onboarding.finances || {};
  const monthlyIncome = Number(finances.monthlyIncome) || 0;
  const currentBalance = Number(finances.currentBalance) || 0;
  const availableBalance = currentBalance + monthlyIncome;
  const monthlyExpenses = Number(finances.monthlyExpenses) || 0;
  const monthlyEmi = Number(finances.monthlyEmi) || 0;
  const monthlySurplus = monthlyIncome - monthlyExpenses - monthlyEmi;

  const savingsGoals = onboarding.goals || [];
  const targetAmount = Number(onboarding.targetAmount) || 0;
  const targetTimeline = onboarding.targetTimeline || "";

  // Dynamic Health Score (0-100) for Recharts gauge
  const healthScore = useMemo(() => {
    if (monthlyIncome <= 0) {
      return availableBalance >= 10000 ? 60 : 35;
    }
    let score = 50 + (monthlySurplus / monthlyIncome) * 40;
    if (availableBalance >= 10000) score += 15;
    else score -= 10;
    if (monthlyEmi / monthlyIncome > 0.4) score -= 20;
    return Math.max(5, Math.min(100, Math.round(score)));
  }, [monthlyIncome, monthlySurplus, availableBalance, monthlyEmi]);

  const spendingChartData = useMemo(() => {
    const positiveSurplus = Math.max(0, monthlySurplus);
    const items = [
      { name: "Expenses", value: monthlyExpenses, color: "#e36b7c" },
      { name: "EMI", value: monthlyEmi, color: "#f3c348" },
      { name: "Surplus", value: positiveSurplus, color: "#35af7b" },
    ].filter((d) => d.value > 0);
    return items.length > 0 ? items : [{ name: "No Data", value: 1, color: "#e4ebe7" }];
  }, [monthlyExpenses, monthlyEmi, monthlySurplus]);

  const gaugeChartData = useMemo(
    () => [
      { name: "Score", value: healthScore, color: healthScore >= 70 ? "#25a86a" : healthScore >= 40 ? "#f3c347" : "#dc5555" },
      { name: "Remaining", value: 100 - healthScore, color: "#e7eae8" },
    ],
    [healthScore]
  );

  // Live financial notifications
  const notifications = useMemo(() => {
    const list: { title: string; detail: string; type: "warn" | "ok" }[] = [];
    if (availableBalance < 10000) {
      list.push({
        title: "Low Safety Reserve (Rule V4)",
        detail: `Available balance (${formatCurrency(availableBalance)}) is below the ₹10,000 minimum buffer.`,
        type: "warn",
      });
    }
    if (monthlySurplus < 0) {
      list.push({
        title: "Monthly Deficit Warning",
        detail: `Monthly expenses + EMI exceed income by ${formatCurrency(Math.abs(monthlySurplus))}.`,
        type: "warn",
      });
    }
    if (monthlyIncome > 0 && monthlyEmi / monthlyIncome > 0.4) {
      list.push({
        title: "High EMI Burden (Rules V6/V7)",
        detail: `EMIs consume ${Math.round((monthlyEmi / monthlyIncome) * 100)}% of monthly income (> 40%).`,
        type: "warn",
      });
    }
    if (decisionsHistory.length > 0) {
      const latest = decisionsHistory[0];
      list.push({
        title: `Latest Decision: ${latest.itemName}`,
        detail: `${latest.finalRecommendation} (${latest.validatorStatus}) for ${formatCurrency(latest.purchaseAmount)}.`,
        type: "ok",
      });
    }
    if (list.length === 0) {
      list.push({
        title: "Finances Looking Healthy",
        detail: `Your safety buffer and monthly surplus (${formatCurrency(monthlySurplus)}) are on track.`,
        type: "ok",
      });
    }
    return list;
  }, [availableBalance, monthlySurplus, monthlyIncome, monthlyEmi, decisionsHistory]);

  const filteredDecisions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return decisionsHistory;
    return decisionsHistory.filter(
      (d) =>
        d.itemName.toLowerCase().includes(q) ||
        d.finalRecommendation.toLowerCase().includes(q) ||
        d.validatorStatus.toLowerCase().includes(q)
    );
  }, [decisionsHistory, searchQuery]);

  const filteredExpenses = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return expensesList;
    return expensesList.filter(
      (e) =>
        e.category.toLowerCase().includes(q) ||
        (e.description || "").toLowerCase().includes(q)
    );
  }, [expensesList, searchQuery]);

  const bills = monthlyEmi > 0
    ? [
        {
          name: "Monthly Loan / EMI",
          amount: formatCurrency(monthlyEmi),
          date: "Monthly commitment",
          icon: "₹",
          color: "#35a77c",
        },
      ]
    : [];

  // PURCHASE ANALYZER & AI ASSISTANT

  async function handleAnalyze(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAnalyzeError("");
    setAnalyzeResult(null);
    setChatResult(null);

    const rawText = purchase.trim();
    if (!rawText) {
      setAnalyzeError('Please type a purchase (e.g. "Laptop worth 80,000") or ask a financial question.');
      return;
    }

    const parsed = parsePurchaseInput(rawText);
    const shouldAskAssistant = analyzerMode === "ask" || !parsed;
    const token = localStorage.getItem("finsafe_token");

    if (shouldAskAssistant) {
      if (!token) {
        const lower = rawText.toLowerCase();
        if (parsed) {
          const preview = computeDemoFallbackAnalysis(
            parsed.item,
            parsed.price,
            currentBalance,
            monthlyIncome,
            monthlyExpenses,
            monthlyEmi
          );
          setChatResult({
            intent: "check_purchase",
            confidence: 0.92,
            amount: parsed.price,
            answer: preview.explanation,
            engine: "DEMO_PREVIEW",
            decision: preview,
          });
          return;
        }
        let demoAnswer = `Your available balance is ${formatCurrency(availableBalance)} with monthly surplus ${formatCurrency(monthlySurplus)}.`;
        let demoIntent = "balance_query";
        if (lower.includes("goal")) {
          demoIntent = "goal_impact";
          demoAnswer = savingsGoals.length
            ? `Active goals: ${savingsGoals.join(", ")} (Total target ${formatCurrency(targetAmount)}).`
            : "No savings goals configured yet.";
        } else if (lower.includes("emi") || lower.includes("bill") || lower.includes("expense")) {
          demoIntent = "upcoming_expenses";
          demoAnswer = `Monthly expenses: ${formatCurrency(monthlyExpenses)}, monthly EMI: ${formatCurrency(monthlyEmi)}. Total monthly outflow: ${formatCurrency(monthlyExpenses + monthlyEmi)}.`;
        }
        setChatResult({
          intent: demoIntent,
          confidence: 0.9,
          answer: demoAnswer,
          engine: "DEMO_PREVIEW",
        });
        return;
      }

      setIsAnalyzing(true);
      try {
        const res = await fetch(`${API_BASE_URL}/api/purchases/ask`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({ query: rawText }),
        });
        if (!res.ok) {
          throw new Error("Could not reach AI assistant on backend.");
        }
        const data: ChatAssistantResult = await res.json();
        setChatResult(data);
        if (data.decision) {
          syncBackendCollections(token);
        }
      } catch (err: any) {
        setAnalyzeError(err?.message || "Unable to reach AI assistant.");
      } finally {
        setIsAnalyzing(false);
      }
      return;
    }

    if (!token) {
      const preview = computeDemoFallbackAnalysis(
        parsed.item,
        parsed.price,
        currentBalance,
        monthlyIncome,
        monthlyExpenses,
        monthlyEmi
      );
      setAnalyzeResult(preview);
      return;
    }

    setIsAnalyzing(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/purchases/analyze`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          query: rawText,
          item: parsed.item,
          price: parsed.price,
          paymentMethod,
        }),
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error("Session expired or unauthorized. Please log in again with your email and password.");
        }
        throw new Error("Could not analyze purchase on backend. Please try again.");
      }

      const data: AnalyzeResult = await res.json();
      setAnalyzeResult(data);
      syncBackendCollections(token);
    } catch (error: any) {
      console.error("Purchase analyze error:", error);
      const rawMsg = error?.message || "";
      if (rawMsg === "Failed to fetch" || rawMsg.includes("NetworkError")) {
        setAnalyzeError("Backend is waking up (Render free tier takes ~30-60s). Please wait a moment and click Analyze again.");
      } else {
        setAnalyzeError(rawMsg || "Unable to connect to purchase analyzer backend.");
      }
    } finally {
      setIsAnalyzing(false);
    }
  }

  // GOALS MODAL & SUPABASE CRUD

  async function openGoalsModal() {
    setGoalsModalOpen(true);
    setGoalError("");

    const token = localStorage.getItem("finsafe_token");
    if (!token) return;

    setGoalsLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/goals`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const list = await res.json();
        const mapped: GoalDetail[] = Array.isArray(list)
          ? list.map((g: any) => ({
              id: g.id,
              name: g.goalName || g.name || "Savings Goal",
              targetAmount: Number(g.targetAmount) || 0,
              savedAmount: Number(g.savedAmount) || 0,
              priority: g.priority || "HIGH",
              targetDate: g.targetDate || "",
              status: g.status || "IN_PROGRESS",
            }))
          : [];
        setDetailedGoals(mapped);
        const total = mapped.reduce((sum, g) => sum + g.targetAmount, 0);
        setOnboarding((prev) => ({
          ...prev,
          goals: mapped.map((g) => g.name),
          targetAmount: total > 0 ? total : prev.targetAmount,
        }));
      }
    } catch (err) {
      console.warn("Unable to load goals:", err);
    } finally {
      setGoalsLoading(false);
    }
  }

  async function handleCreateGoal(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setGoalError("");

    const trimmedName = newGoalName.trim();
    const target = Number(newGoalTarget);
    const saved = Number(newGoalSaved) || 0;

    if (!trimmedName) {
      setGoalError("Please enter a goal name.");
      return;
    }
    if (!target || target <= 0) {
      setGoalError("Please enter a valid target amount greater than 0.");
      return;
    }

    const defaultDate = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0];
    const targetDate = newGoalDate || defaultDate;

    const token = localStorage.getItem("finsafe_token");
    if (!token) {
      const localGoal: GoalDetail = {
        id: Date.now(),
        name: trimmedName,
        targetAmount: target,
        savedAmount: saved,
        priority: newGoalPriority,
        targetDate,
        status: saved >= target ? "REACHED" : "IN_PROGRESS",
      };
      const updated = [...detailedGoals, localGoal];
      setDetailedGoals(updated);
      const total = updated.reduce((sum, g) => sum + g.targetAmount, 0);
      setOnboarding((prev) => {
        const next = { ...prev, goals: updated.map((g) => g.name), targetAmount: total };
        localStorage.setItem("finsafe_onboarding", JSON.stringify(next));
        return next;
      });
      setNewGoalName("");
      setNewGoalTarget("");
      setNewGoalSaved("");
      setNewGoalDate("");
      return;
    }

    setGoalSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/goals`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          goalName: trimmedName,
          targetAmount: target,
          savedAmount: saved,
          targetDate,
          priority: newGoalPriority,
          status: saved >= target ? "REACHED" : "IN_PROGRESS",
        }),
      });

      if (!res.ok) {
        throw new Error("Could not save goal to Supabase. Please verify your inputs.");
      }

      const created = await res.json();
      const addedGoal: GoalDetail = {
        id: created.id,
        name: created.goalName || trimmedName,
        targetAmount: Number(created.targetAmount) || target,
        savedAmount: Number(created.savedAmount) || saved,
        priority: created.priority || newGoalPriority,
        targetDate: created.targetDate || targetDate,
        status: created.status || "IN_PROGRESS",
      };

      const updated = [...detailedGoals, addedGoal];
      setDetailedGoals(updated);
      const total = updated.reduce((sum, g) => sum + g.targetAmount, 0);
      setOnboarding((prev) => ({
        ...prev,
        goals: updated.map((g) => g.name),
        targetAmount: total,
      }));
      setNewGoalName("");
      setNewGoalTarget("");
      setNewGoalSaved("");
      setNewGoalDate("");
    } catch (err: any) {
      setGoalError(err?.message || "Failed to create goal.");
    } finally {
      setGoalSaving(false);
    }
  }

  async function handleBoostGoalSavings(goal: GoalDetail, increment: number) {
    setGoalError("");
    const newSaved = Math.min(goal.targetAmount, Math.max(0, goal.savedAmount + increment));
    const token = localStorage.getItem("finsafe_token");

    if (!token || !goal.id) {
      setDetailedGoals((prev) =>
        prev.map((g) =>
          g.name === goal.name && g.id === goal.id
            ? { ...g, savedAmount: newSaved, status: newSaved >= g.targetAmount ? "REACHED" : "IN_PROGRESS" }
            : g
        )
      );
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/goals/${goal.id}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ savedAmount: newSaved }),
      });
      if (!res.ok) throw new Error("Failed to update goal savings.");
      const updated = await res.json();
      setDetailedGoals((prev) =>
        prev.map((g) =>
          g.id === goal.id
            ? {
                ...g,
                savedAmount: Number(updated.savedAmount) || newSaved,
                status: updated.status || g.status,
              }
            : g
        )
      );
    } catch (err: any) {
      setGoalError(err?.message || "Unable to update goal.");
    }
  }

  async function handleDeleteGoal(goal: GoalDetail, idx: number) {
    setGoalError("");
    const token = localStorage.getItem("finsafe_token");

    if (!token || !goal.id) {
      const next = detailedGoals.filter((_, i) => i !== idx);
      setDetailedGoals(next);
      const total = next.reduce((sum, g) => sum + g.targetAmount, 0);
      setOnboarding((prev) => {
        const updated = { ...prev, goals: next.map((g) => g.name), targetAmount: total };
        localStorage.setItem("finsafe_onboarding", JSON.stringify(updated));
        return updated;
      });
      return;
    }

    try {
      const res = await fetch(`${API_BASE_URL}/api/goals/${goal.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Could not delete goal.");
      const next = detailedGoals.filter((g) => g.id !== goal.id);
      setDetailedGoals(next);
      const total = next.reduce((sum, g) => sum + g.targetAmount, 0);
      setOnboarding((prev) => ({ ...prev, goals: next.map((g) => g.name), targetAmount: total }));
    } catch (err: any) {
      setGoalError(err?.message || "Failed to delete goal.");
    }
  }

  // EXPENSE TRACKING CRUD

  async function handleLogExpense(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setExpenseError("");
    const amt = Number(expenseAmount);
    if (!amt || amt <= 0) {
      setExpenseError("Please enter a valid positive amount.");
      return;
    }

    const token = localStorage.getItem("finsafe_token");
    if (!token) {
      const localExp: ExpenseRecord = {
        id: Date.now(),
        category: expenseCategory,
        amount: amt,
        description: expenseDesc.trim() || expenseCategory,
        expenseDate,
      };
      const updated = [localExp, ...expensesList];
      setExpensesList(updated);
      localStorage.setItem("finsafe_demo_expenses", JSON.stringify(updated));
      setOnboarding((prev) => {
        const nextFin = {
          ...prev.finances,
          monthlyExpenses: (Number(prev.finances?.monthlyExpenses) || 0) + amt,
        };
        const next = { ...prev, finances: nextFin };
        localStorage.setItem("finsafe_onboarding", JSON.stringify(next));
        return next;
      });
      setExpenseAmount("");
      setExpenseDesc("");
      setExpenseModalOpen(false);
      return;
    }

    setExpenseSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/expenses`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          category: expenseCategory,
          amount: amt,
          description: expenseDesc.trim() || expenseCategory,
          expenseDate,
        }),
      });
      if (!res.ok) throw new Error("Could not record expense in Supabase.");
      setExpenseAmount("");
      setExpenseDesc("");
      setExpenseModalOpen(false);
      await syncBackendCollections(token);
    } catch (err: any) {
      setExpenseError(err?.message || "Failed to log expense.");
    } finally {
      setExpenseSaving(false);
    }
  }

  async function handleDeleteExpense(exp: ExpenseRecord) {
    const token = localStorage.getItem("finsafe_token");
    if (!token || !exp.id) {
      const updated = expensesList.filter((e) => e.id !== exp.id);
      setExpensesList(updated);
      localStorage.setItem("finsafe_demo_expenses", JSON.stringify(updated));
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/expenses/${exp.id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        await syncBackendCollections(token);
      }
    } catch (err) {
      console.warn("Delete expense error:", err);
    }
  }

  // SETTINGS MODAL (ACCOUNT + APPEARANCE)

  function openSettingsModal(defaultTab: "account" | "appearance" = "account") {
    setSettingsTab(defaultTab);
    setAccountError("");
    setAccountSuccess("");
    setAccountForm({
      fullName: user.name || user.fullName || "",
      email: user.email || "",
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    });
    setSettingsModalOpen(true);
  }

  function handleChangeTheme(nextTheme: "light" | "dark") {
    setTheme(nextTheme);
    localStorage.setItem("finsafe_theme", nextTheme);
    document.documentElement.setAttribute("data-theme", nextTheme);
  }

  async function handleUpdateAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAccountError("");
    setAccountSuccess("");

    const trimmedName = accountForm.fullName.trim();
    const trimmedEmail = accountForm.email.trim().toLowerCase();
    const wantsPasswordChange = Boolean(accountForm.newPassword || accountForm.confirmPassword);

    if (!trimmedName) {
      setAccountError("Username cannot be empty.");
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setAccountError("Please enter a valid email address.");
      return;
    }
    if (wantsPasswordChange) {
      if (!accountForm.currentPassword) {
        setAccountError("Please enter your current password to set a new password.");
        return;
      }
      if (accountForm.newPassword.length < 6) {
        setAccountError("New password must be at least 6 characters.");
        return;
      }
      if (accountForm.newPassword !== accountForm.confirmPassword) {
        setAccountError("New password and confirm password do not match.");
        return;
      }
    }

    const token = localStorage.getItem("finsafe_token");
    if (!token) {
      if (wantsPasswordChange) {
        setAccountError("Password change is only available when signed in with a real account.");
        return;
      }
      const nextUser = { ...user, name: trimmedName, fullName: trimmedName, email: trimmedEmail };
      setUser(nextUser);
      localStorage.setItem("finsafe_user", JSON.stringify(nextUser));
      setAccountSuccess("Username and email updated locally (Demo Preview).");
      return;
    }

    setAccountSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/account`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: trimmedName,
          email: trimmedEmail,
          currentPassword: wantsPasswordChange ? accountForm.currentPassword : null,
          newPassword: wantsPasswordChange ? accountForm.newPassword : null,
        }),
      });

      if (!res.ok) {
        let errMsg = "Could not update account settings.";
        try {
          const errJson = await res.json();
          if (errJson?.message) errMsg = errJson.message;
        } catch {
          // keep fallback error
        }
        throw new Error(errMsg);
      }

      const data = await res.json();
      if (data.token) {
        localStorage.setItem("finsafe_token", data.token);
      }
      const nextUser = {
        ...user,
        name: data.fullName || trimmedName,
        fullName: data.fullName || trimmedName,
        email: data.email || trimmedEmail,
      };
      setUser(nextUser);
      localStorage.setItem("finsafe_user", JSON.stringify(nextUser));
      setAccountForm((prev) => ({
        ...prev,
        fullName: nextUser.name || "",
        email: nextUser.email || "",
        currentPassword: "",
        newPassword: "",
        confirmPassword: "",
      }));
      setAccountSuccess(
        wantsPasswordChange
          ? "Username, email, and password updated successfully!"
          : "Account details updated successfully!"
      );
    } catch (err: any) {
      const rawMsg = err?.message || "";
      if (rawMsg === "Failed to fetch" || rawMsg.includes("NetworkError")) {
        setAccountError("Backend is waking up. Please try again in a moment.");
      } else {
        setAccountError(rawMsg || "Failed to update account settings.");
      }
    } finally {
      setAccountSaving(false);
    }
  }

  // UPDATE PROFILE MODAL & SUPABASE SYNC

  async function openProfileModal() {
    setProfileModalOpen(true);
    setProfileError("");
    setProfileSuccess("");
    setProfileForm({
      fullName: user.name || user.fullName || "",
      age: onboarding.profile?.age ? String(onboarding.profile.age) : "",
      occupation: onboarding.profile?.occupation || "",
      employmentStatus: onboarding.profile?.employment || "FULL_TIME",
      currentBalance: currentBalance ? String(currentBalance) : "0",
      monthlyIncome: monthlyIncome ? String(monthlyIncome) : "0",
      monthlyExpenses: monthlyExpenses ? String(monthlyExpenses) : "0",
      monthlyEmi: monthlyEmi ? String(monthlyEmi) : "0",
    });

    const token = localStorage.getItem("finsafe_token");
    if (!token) return;

    setProfileLoading(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/financial-profile`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        const data = await res.json();
        setProfileForm({
          fullName: data.fullName || user.name || "",
          age: data.age ? String(data.age) : "",
          occupation: data.occupation || "",
          employmentStatus: data.employmentStatus || "FULL_TIME",
          currentBalance: data.currentBalance !== undefined && data.currentBalance !== null ? String(data.currentBalance) : "0",
          monthlyIncome: data.monthlyIncome !== undefined && data.monthlyIncome !== null ? String(data.monthlyIncome) : "0",
          monthlyExpenses: data.monthlyExpenses !== undefined && data.monthlyExpenses !== null ? String(data.monthlyExpenses) : "0",
          monthlyEmi: data.monthlyEmi !== undefined && data.monthlyEmi !== null ? String(data.monthlyEmi) : "0",
        });
      }
    } catch (err) {
      console.warn("Unable to load profile:", err);
    } finally {
      setProfileLoading(false);
    }
  }

  async function handleUpdateProfile(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setProfileError("");
    setProfileSuccess("");

    const trimmedName = profileForm.fullName.trim();
    if (!trimmedName) {
      setProfileError("Full name cannot be empty.");
      return;
    }

    const payload = {
      fullName: trimmedName,
      age: profileForm.age ? Number(profileForm.age) : undefined,
      occupation: profileForm.occupation.trim() || "Working Professional",
      employmentStatus: profileForm.employmentStatus || "FULL_TIME",
      currentBalance: Number(profileForm.currentBalance) || 0,
      monthlyIncome: Number(profileForm.monthlyIncome) || 0,
      monthlyExpenses: Number(profileForm.monthlyExpenses) || 0,
      monthlyEmi: Number(profileForm.monthlyEmi) || 0,
    };

    const token = localStorage.getItem("finsafe_token");
    if (!token) {
      const nextUser = { ...user, name: payload.fullName, fullName: payload.fullName };
      const nextOnboarding: OnboardingData = {
        ...onboarding,
        profile: {
          age: payload.age,
          occupation: payload.occupation,
          employment: payload.employmentStatus,
        },
        finances: {
          currentBalance: payload.currentBalance,
          monthlyIncome: payload.monthlyIncome,
          monthlyExpenses: payload.monthlyExpenses,
          monthlyEmi: payload.monthlyEmi,
        },
      };
      setUser(nextUser);
      setOnboarding(nextOnboarding);
      localStorage.setItem("finsafe_user", JSON.stringify(nextUser));
      localStorage.setItem("finsafe_onboarding", JSON.stringify(nextOnboarding));
      setProfileSuccess("Profile updated locally (Demo Preview).");
      return;
    }

    setProfileSaving(true);
    try {
      const res = await fetch(`${API_BASE_URL}/api/financial-profile`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        if (res.status === 401 || res.status === 403) {
          throw new Error("Session expired. Please log in again.");
        }
        throw new Error("Could not update profile in Supabase.");
      }

      const saved = await res.json();
      const nextUser = {
        ...user,
        name: saved.fullName || payload.fullName,
        fullName: saved.fullName || payload.fullName,
        email: saved.email || user.email,
      };
      const nextOnboarding: OnboardingData = {
        ...onboarding,
        profile: {
          age: saved.age ?? payload.age,
          occupation: saved.occupation ?? payload.occupation,
          employment: saved.employmentStatus ?? payload.employmentStatus,
        },
        finances: {
          currentBalance: Number(saved.currentBalance ?? payload.currentBalance),
          monthlyIncome: Number(saved.monthlyIncome ?? payload.monthlyIncome),
          monthlyExpenses: Number(saved.monthlyExpenses ?? payload.monthlyExpenses),
          monthlyEmi: Number(saved.monthlyEmi ?? payload.monthlyEmi),
        },
      };

      setUser(nextUser);
      setOnboarding(nextOnboarding);
      localStorage.setItem("finsafe_user", JSON.stringify(nextUser));
      localStorage.setItem("finsafe_onboarding", JSON.stringify(nextOnboarding));
      setProfileSuccess("Profile updated and synced to Supabase!");
    } catch (err: any) {
      const rawMsg = err?.message || "";
      if (rawMsg === "Failed to fetch" || rawMsg.includes("NetworkError")) {
        setProfileError("Backend is waking up (Render free tier takes ~30-60s). Please try saving again.");
      } else {
        setProfileError(rawMsg || "Unable to update profile.");
      }
    } finally {
      setProfileSaving(false);
    }
  }

  // LOADING STATE

  if (!isLoaded) {
    return (
      <main className="dashboard-shell">
        <div style={{ padding: 50, textAlign: "center" }}>
          Loading your FinSafe dashboard...
        </div>
      </main>
    );
  }

  return (
    <main className="dashboard-shell" id="dashboard">

      {/* SIDEBAR */}

      <aside
        className={`sidebar ${
          sidebarOpen ? "sidebar-open" : ""
        }`}
      >
        <div className="brand">
          <div className="brand-name">
            <ShieldCheck size={32} className="brand-logo" />
            FinSafe
          </div>

          <div className="brand-tagline">
            Plan Smart. Spend Safe.
          </div>

          <button
            className="mobile-close"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close menu"
          >
            <X size={21} />
          </button>
        </div>

        <nav className="nav-list">
          {navigation.map((item, index) => {
            const Icon = item.icon;

            return (
              <a
                href={item.href}
                key={item.name}
                onClick={(e) => {
                  setSidebarOpen(false);
                  if (item.name === "Settings") {
                    e.preventDefault();
                    openSettingsModal("account");
                  } else if (item.name === "Help & Support") {
                    e.preventDefault();
                    setHelpModalOpen(true);
                  }
                }}
                className={`nav-item ${
                  index === 0 ? "active" : ""
                }`}
              >
                <Icon size={20} />
                <span>{item.name}</span>
              </a>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          Your Financial
          <br />
          Well-being, Our Priority.
          <div className="footer-leaf">🌿</div>
        </div>
      </aside>

      {/* MAIN CONTENT */}

      <section className="main-content">

        {/* HEADER */}

        <header className="topbar">

          <button
            className="mobile-menu-button"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <Menu size={22} />
          </button>

          <form
            className="search-box"
            onSubmit={(e) => {
              e.preventDefault();
              if (parsePurchaseInput(searchQuery)) {
                setPurchase(searchQuery);
                document.getElementById("analyzer")?.scrollIntoView({ behavior: "smooth" });
              } else if (searchQuery.trim()) {
                document.getElementById("history")?.scrollIntoView({ behavior: "smooth" });
              }
            }}
          >
            <Search size={20} />
            <input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search decisions, expenses, or type purchase..."
              aria-label="Search financial dashboard"
            />
          </form>

          <div className="profile-area">

            <div className="profile-menu-wrapper" ref={notificationMenuRef}>
              <button
                type="button"
                className="icon-button"
                aria-label="Notifications"
                onClick={() => setNotificationsOpen((o) => !o)}
              >
                <Bell size={22} />
                <span className="notification-dot" />
              </button>

              {notificationsOpen && (
                <div className="profile-dropdown notification-dropdown" role="menu">
                  <div className="profile-dropdown-header">
                    <strong>Safety Alerts & Insights</strong>
                    <span>{notifications.length} active notice(s)</span>
                  </div>
                  {notifications.map((n, idx) => (
                    <div className="notification-item" key={idx}>
                      <div className="notification-title">
                        {n.type === "warn" ? (
                          <AlertTriangle size={14} color="#d97706" />
                        ) : (
                          <CheckCircle size={14} color="#239b56" />
                        )}
                        <strong>{n.title}</strong>
                      </div>
                      <p>{n.detail}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="profile-menu-wrapper" ref={profileMenuRef}>
              <button
                type="button"
                className="profile profile-trigger"
                onClick={() => setProfileMenuOpen((open) => !open)}
                aria-expanded={profileMenuOpen}
                aria-haspopup="menu"
              >
                <div className="avatar">{initials}</div>

                <span className="profile-name">
                  {userName}
                </span>

                <ChevronDown size={15} />
              </button>

              {profileMenuOpen && (
                <div className="profile-dropdown" role="menu">
                  <div className="profile-dropdown-header">
                    <strong>{userName}</strong>
                    <span>{user.email || "Demo Session"}</span>
                  </div>
                  <button
                    type="button"
                    className="profile-dropdown-item"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      openProfileModal();
                    }}
                  >
                    <User size={15} />
                    Update Profile
                  </button>
                  <button
                    type="button"
                    className="profile-dropdown-item"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      openGoalsModal();
                    }}
                  >
                    <Target size={15} />
                    Manage Goals
                  </button>
                  <button
                    type="button"
                    className="profile-dropdown-item"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      setExpenseModalOpen(true);
                    }}
                  >
                    <Plus size={15} />
                    Log Expense
                  </button>
                  <button
                    type="button"
                    className="profile-dropdown-item"
                    role="menuitem"
                    onClick={() => {
                      setProfileMenuOpen(false);
                      openSettingsModal("account");
                    }}
                  >
                    <Settings size={15} />
                    Settings
                  </button>
                  <button
                    type="button"
                    className="profile-dropdown-item profile-dropdown-logout"
                    role="menuitem"
                    onClick={handleLogout}
                  >
                    <LogOut size={15} />
                    Log Out
                  </button>
                </div>
              )}
            </div>

          </div>
        </header>

        {/* HERO SECTION */}

        <section className="hero-section">

          <div className="hero-main">

            <h1 className="welcome-title">
              Welcome, {firstName}! 👋
            </h1>

            <p className="welcome-subtitle">
              Take control of your finances, one smart
              decision at a time.
            </p>

            {/* BALANCE AND INCOME */}

            <div className="stats-strip">

              <Wallet size={39} color="#53c99c" />

              <div className="stat-item">

                <div className="stat-label">
                  Available Balance
                </div>

                <div className="stat-value">
                  {showBalance
                    ? formatCurrency(availableBalance)
                    : "••••••"}

                  <button
                    type="button"
                    onClick={() =>
                      setShowBalance(!showBalance)
                    }
                    aria-label={
                      showBalance
                        ? "Hide balance"
                        : "Show balance"
                    }
                    style={{
                      background: "none",
                      border: "none",
                      color: "inherit",
                      cursor: "pointer",
                      marginLeft: 8,
                    }}
                  >
                    {showBalance ? (
                      <Eye size={17} />
                    ) : (
                      <EyeOff size={17} />
                    )}
                  </button>
                </div>

              </div>

            </div>

          </div>

          <div className="hero-aside">
            <p className="quote">
              "A better financial future
              <br />
              is in your hands."
            </p>
          </div>

        </section>

        {/* OVERVIEW ROW */}

        <section className="overview-layout">

          <div className="dashboard-grid">

            {/* SPENDING OVERVIEW (RECHARTS DONUT) */}

            <div className="panel spending-panel">

              <div className="panel-heading">

                <div className="heading-left">
                  <ChartColumn
                    className="heading-icon"
                    size={23}
                  />
                  Spending Overview
                </div>

                <span className="small-select">
                  This Month
                </span>

              </div>

              <div className="spending-content">

                <div className="recharts-donut-wrap">
                  <PieChart width={126} height={126}>
                    <Pie
                      data={spendingChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={38}
                      outerRadius={54}
                      paddingAngle={2}
                      stroke="none"
                    >
                      {spendingChartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val) => formatCurrency(Number(val ?? 0))}
                    />
                  </PieChart>
                  <div className="recharts-donut-center">
                    <strong>{formatCurrency(monthlyExpenses)}</strong>
                    <span>Spent</span>
                  </div>
                </div>

                <div className="legend">

                  <div className="legend-row">
                    <span className="legend-name">
                      <span
                        className="legend-dot"
                        style={{ background: "#e36b7c" }}
                      />
                      Expenses
                    </span>

                    <strong>
                      {formatCurrency(monthlyExpenses)}
                    </strong>
                  </div>

                  <div className="legend-row">
                    <span className="legend-name">
                      <span
                        className="legend-dot"
                        style={{ background: "#f3c348" }}
                      />
                      EMI
                    </span>

                    <strong>
                      {formatCurrency(monthlyEmi)}
                    </strong>
                  </div>

                  <div className="legend-row">
                    <span className="legend-name">
                      <span
                        className="legend-dot"
                        style={{ background: "#35af7b" }}
                      />
                      Monthly Surplus
                    </span>

                    <strong>
                      {formatCurrency(monthlySurplus)}
                    </strong>
                  </div>

                </div>

              </div>

              <div className="spending-footer">
                <span className="green-pill">
                  <TrendingDown size={14} />
                  Your monthly allocation
                </span>
              </div>

            </div>

            {/* FINANCIAL HEALTH (RECHARTS GAUGE) */}

            <div className="panel health-panel">

              <div className="panel-heading">

                <div className="heading-left">
                  <HeartPulse
                    className="heading-icon"
                    size={24}
                  />
                  Your Financial Health
                </div>

                <Info size={18} color="#71857b" />

              </div>

              <div className="health-content">

                <div className="recharts-gauge-wrap">
                  <PieChart width={150} height={86}>
                    <Pie
                      data={gaugeChartData}
                      dataKey="value"
                      startAngle={180}
                      endAngle={0}
                      cx="50%"
                      cy={74}
                      innerRadius={46}
                      outerRadius={60}
                      stroke="none"
                    >
                      {gaugeChartData.map((entry, idx) => (
                        <Cell key={idx} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                  <div className="recharts-gauge-label">
                    <strong>{healthScore}</strong>
                    <span>/ 100</span>
                  </div>
                </div>

                <div className="health-score">
                  {formatCurrency(monthlySurplus)}
                </div>

                <div className="health-status">
                  <CheckCircle
                    size={17}
                    fill={
                      monthlySurplus >= 0
                        ? "#239b56"
                        : "#dc5555"
                    }
                    color="white"
                  />

                  {monthlySurplus >= 0
                    ? "Monthly Surplus"
                    : "Monthly Deficit"}
                </div>

                <p className="health-message">
                  Income minus expenses and EMI
                </p>

              </div>

            </div>

            {/* UPCOMING BILLS */}

            <div className="panel bills-panel">

              <div className="panel-heading">

                <div className="heading-left">
                  <CalendarDays
                    className="heading-icon"
                    size={22}
                  />
                  Monthly Commitments
                </div>

              </div>

              <div className="bill-list">

                {bills.length > 0 ? (
                  bills.map((bill) => (
                    <div
                      className="bill-row"
                      key={bill.name}
                    >

                      <div className="bill-name">

                        <span
                          className="bill-icon"
                          style={{ color: bill.color }}
                        >
                          {bill.icon}
                        </span>

                        {bill.name}

                      </div>

                      <div>
                        <div className="bill-amount">
                          {bill.amount}
                        </div>

                        <div className="bill-date">
                          {bill.date}
                        </div>
                      </div>

                    </div>
                  ))
                ) : (
                  <p style={{ padding: 20, color: "#71857b" }}>
                    No monthly EMI commitments added.
                  </p>
                )}

              </div>

            </div>

          </div>

          {/* GOALS PANEL */}

          <aside className="goals-panel" id="goals">

            <div className="panel-heading">

              <div className="heading-left">
                <Target size={25} />
                Your Goals
              </div>

            </div>

            <div style={{ marginBottom: 20 }}>
              <div className="goal-name">
                Total Savings Target
              </div>

              <div className="goal-amount">
                {formatCurrency(targetAmount)}
              </div>

              <div className="goal-footer">
                {targetTimeline
                  ? `Timeline: ${targetTimeline}`
                  : "Set your savings timeline"}
              </div>
            </div>

            {savingsGoals.length > 0 ? (
              savingsGoals.map((goal, idx) => (
                <div
                  className="goal-item"
                  key={`${goal}-${idx}`}
                >

                  <div
                    className="goal-image"
                    style={{
                      backgroundImage: `url(${getGoalImage(goal)})`,
                    }}
                  />

                  <div className="goal-info">

                    <div className="goal-name">
                      {goal}
                    </div>

                    <div className="goal-footer">
                      Protected savings goal
                    </div>

                  </div>

                </div>
              ))
            ) : (
              <p style={{ color: "#d5e6df" }}>
                You haven't selected any goals yet.
              </p>
            )}

            <button
              type="button"
              className="outline-button"
              onClick={openGoalsModal}
            >
              View All Goals <ArrowRight size={15} />
            </button>

          </aside>

        </section>

        {/* LOWER DASHBOARD ROW */}

        <section className="lower-grid">

          {/* PURCHASE ANALYZER + AI ASSISTANT */}

          <div
            className="panel analyzer-panel"
            id="analyzer"
          >

            <div className="panel-heading">

              <div className="heading-left">
                <Sparkles
                  size={26}
                  className="sparkle-icon"
                />

                <span className="analyzer-title">
                  Purchase Analyzer & AI Advisor
                </span>

              </div>

              <div className="analyzer-mode-tabs">
                <button
                  type="button"
                  className={`mode-tab ${analyzerMode === "analyze" ? "active" : ""}`}
                  onClick={() => setAnalyzerMode("analyze")}
                >
                  Purchase Check
                </button>
                <button
                  type="button"
                  className={`mode-tab ${analyzerMode === "ask" ? "active" : ""}`}
                  onClick={() => setAnalyzerMode("ask")}
                >
                  <Bot size={13} /> Ask AI
                </button>
              </div>

            </div>

            <p className="analyzer-description">
              {analyzerMode === "analyze"
                ? "Check if your desired purchase is safe using stress testing & V1–V9 rules."
                : "Ask questions about your balance, upcoming EMIs, goals, or any purchase."}
            </p>

            <form
              className="analyzer-form"
              onSubmit={handleAnalyze}
            >

              {analyzerMode === "analyze" ? (
                <ShoppingCart size={19} color="#426f5c" />
              ) : (
                <Bot size={19} color="#426f5c" />
              )}

              <input
                value={purchase}
                onChange={(e) => {
                  setPurchase(e.target.value);
                  setAnalyzeError("");
                }}
                placeholder={
                  analyzerMode === "analyze"
                    ? "e.g. Laptop worth ₹80,000"
                    : "e.g. What is my balance? / Can I buy a phone for 25k?"
                }
                aria-label="Enter your desired purchase or question"
              />

              {analyzerMode === "analyze" && (
                <select
                  className="payment-method-select"
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value as "AUTO" | "UPFRONT" | "EMI")}
                  aria-label="Payment method"
                >
                  <option value="AUTO">Auto Compare</option>
                  <option value="UPFRONT">Upfront</option>
                  <option value="EMI">EMI</option>
                </select>
              )}

              <button
                type="submit"
                className="primary-button"
                disabled={isAnalyzing}
              >
                {isAnalyzing ? "Running..." : analyzerMode === "analyze" ? "Analyze" : "Ask"} <ArrowRight size={15} />
              </button>

            </form>

            {analyzeError && (
              <p className="analyzer-message analyzer-error" role="alert">
                {analyzeError}
              </p>
            )}

            {chatResult && (
              <div className="analyzer-result-card" role="status">
                <div className="analyzer-result-header">
                  <span className="validator-pill">
                    Intent: {chatResult.intent} ({Math.round((chatResult.confidence || 0) * 100)}%)
                  </span>
                  {chatResult.engine && (
                    <span className="preview-pill">{chatResult.engine}</span>
                  )}
                </div>
                <p className="analyzer-result-text">{chatResult.answer}</p>
              </div>
            )}

            {(() => {
              const displayDecision = analyzeResult || chatResult?.decision || null;
              if (!displayDecision) return null;
              return (
                <div className="analyzer-result-card" role="status">
                  <div className="analyzer-result-header">
                    <span
                      className={`verdict-badge verdict-${displayDecision.finalRecommendation
                        .toLowerCase()
                        .replace(/\s+/g, "-")}`}
                    >
                      {displayDecision.finalRecommendation}
                    </span>
                    <span className="validator-pill">
                      Validator: {displayDecision.validatorStatus}
                    </span>
                    {displayDecision.analysisSource && (
                      <span className="validator-pill">
                        {displayDecision.analysisSource === "PYTHON_AI_ENGINE"
                          ? "Python AI Engine"
                          : displayDecision.analysisSource === "DEMO_PREVIEW"
                            ? "Demo Preview"
                            : "Java Safety Engine"}
                      </span>
                    )}
                    {displayDecision.intent && (
                      <span className="preview-pill">
                        {displayDecision.intent} ({Math.round((displayDecision.confidence || 0) * 100)}%)
                      </span>
                    )}
                  </div>

                  <p className="analyzer-result-text">
                    {displayDecision.explanation}
                  </p>

                  <div className="analyzer-result-metrics">
                    <span>
                      Max Safe Purchase:{" "}
                      <strong>{formatCurrency(displayDecision.maxSafePurchase ?? 0)}</strong>
                    </span>
                    {displayDecision.projectedBalanceTypical !== undefined && (
                      <span>
                        Typical Balance:{" "}
                        <strong>{formatCurrency(displayDecision.projectedBalanceTypical)}</strong>
                      </span>
                    )}
                    {displayDecision.projectedBalanceBadCase !== undefined && (
                      <span>
                        Bad-Case Balance:{" "}
                        <strong>{formatCurrency(displayDecision.projectedBalanceBadCase)}</strong>
                      </span>
                    )}
                    {displayDecision.triggeredRules && displayDecision.triggeredRules.length > 0 && (
                      <span>
                        Rules: <strong>{displayDecision.triggeredRules.join(", ")}</strong>
                      </span>
                    )}
                  </div>

                  {displayDecision.paymentOptions && displayDecision.paymentOptions.length > 0 && (
                    <div className="analyzer-subpanel">
                      <strong>Buy Now vs EMI Comparison:</strong>
                      <div className="payment-options-grid">
                        {displayDecision.paymentOptions.map((opt, i) => (
                          <div className="payment-option-chip" key={i}>
                            <span>
                              {opt.option === "buy_now"
                                ? "Pay Full"
                                : `${opt.tenureMonths}m EMI (${formatCurrency(opt.monthlyPayment)}/mo)`}
                            </span>
                            <strong className={`opt-verdict-${opt.verdict}`}>
                              {opt.verdict === "insufficient_cash"
                                ? "Insufficient Cash"
                                : opt.verdict === "high_dti"
                                  ? "High EMI Burden"
                                  : opt.verdict === "not_affordable"
                                    ? "Not Affordable"
                                    : opt.verdict === "risky"
                                      ? "Risky"
                                      : "Affordable"}
                            </strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {displayDecision.goalImpacts && displayDecision.goalImpacts.length > 0 && (
                    <div className="analyzer-subpanel">
                      <strong>Goal Impact:</strong>
                      <div className="payment-options-grid">
                        {displayDecision.goalImpacts.map((gi, i) => (
                          <div className="payment-option-chip" key={i}>
                            <span>
                              {gi.goalName} ({gi.priority})
                            </span>
                            <strong>{gi.status.replace(/_/g, " ")}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}

            <div className="suggestions">
              {analyzerMode === "analyze" ? "Popular Suggestions:" : "Try Asking:"}

              <div className="suggestion-list">
                {analyzerMode === "analyze"
                  ? suggestions.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          type="button"
                          className="suggestion-chip"
                          key={item.name}
                          onClick={() => {
                            setPurchase(item.sample);
                            setAnalyzeError("");
                            setAnalyzeResult(null);
                            setChatResult(null);
                          }}
                        >
                          <Icon size={14} />
                          {item.name}
                        </button>
                      );
                    })
                  : assistantPrompts.map((prompt) => (
                      <button
                        type="button"
                        className="suggestion-chip"
                        key={prompt}
                        onClick={() => {
                          setPurchase(prompt);
                          setAnalyzeError("");
                        }}
                      >
                        <Bot size={13} />
                        {prompt}
                      </button>
                    ))}
              </div>
            </div>

            <img
              className="analyzer-laptop"
              src="https://images.unsplash.com/photo-1496181133206-80ce9b88a853?w=600"
              alt="Laptop"
            />

          </div>

          {/* FINANCIAL SUMMARY */}

          <div className="panel decision-panel">

            <div className="decision-top">

              <div className="decision-info">

                <span className="decision-label">
                  <CheckCircle
                    size={13}
                    fill="#269c53"
                    color="white"
                  />
                  Your Financial Summary
                </span>

                <h2 className="decision-title">
                  {monthlySurplus >= 0
                    ? "You're on track"
                    : "Review spending"}
                </h2>

                <p className="decision-description">
                  Your monthly income after accounting
                  for expenses and EMI.
                </p>

              </div>

              <div className="safety-score">
                <strong>
                  {formatCurrency(monthlySurplus)}
                </strong>

                <span>Monthly Surplus</span>
              </div>

            </div>

            <div className="check-row">

              <ChartColumn
                size={22}
                color="#249c67"
              />

              <div>
                <strong>Available Balance</strong>
                <p>
                  {showBalance ? formatCurrency(availableBalance) : "••••••"}
                </p>
              </div>

              <ChevronDown size={15} />

            </div>

            <div className="check-row">

              <ShieldCheck
                size={22}
                color="#249c67"
              />

              <div>
                <strong>Monthly Expenses + EMI</strong>
                <p>
                  {formatCurrency(monthlyExpenses + monthlyEmi)}
                </p>
              </div>

              <ChevronDown size={15} />

            </div>

          </div>

          {/* RIGHT SIDE */}

          <div className="right-column">

            <div className="panel quick-panel">

              <div className="panel-heading">

                <div className="heading-left">
                  <Zap size={22} color="#35a77c" />
                  Quick Actions
                </div>

              </div>

              <div className="quick-actions">

                {[
                  {
                    name: "View Financial History",
                    icon: Clock,
                    href: "#history",
                  },
                  {
                    name: "Manage Goals",
                    icon: Target,
                    href: "#goals",
                  },
                  {
                    name: "Update Profile",
                    icon: User,
                    href: "#settings",
                  },
                  {
                    name: "Track Expenses",
                    icon: Plus,
                    href: "#history",
                  },
                ].map((action) => {
                  const Icon = action.icon;

                  return (
                    <a
                      href={action.href}
                      className="quick-action"
                      key={action.name}
                      onClick={(e) => {
                        if (action.name === "Manage Goals") {
                          e.preventDefault();
                          openGoalsModal();
                        } else if (action.name === "Update Profile") {
                          e.preventDefault();
                          openProfileModal();
                        } else if (action.name === "Track Expenses") {
                          e.preventDefault();
                          setExpenseModalOpen(true);
                        }
                      }}
                    >

                      <span className="quick-action-label">
                        <Icon size={16} />
                        {action.name}
                      </span>

                      <ArrowRight size={14} />

                    </a>
                  );
                })}

              </div>

            </div>

            {/* PROMOTIONAL CARD */}

            <div className="promo-card">

              <div>
                <strong>Smarter Decisions.</strong>
                <br />
                A Healthier Tomorrow.
              </div>

              <div className="promo-plant">
                🌱
              </div>

            </div>

          </div>

        </section>

        {/* FINANCIAL HISTORY & EXPENSE TRACKING SECTION */}

        <section className="history-grid" id="history">
          <div className="panel history-panel">
            <div className="panel-heading">
              <div className="heading-left">
                <FileText className="heading-icon" size={22} />
                Decision Audit History
              </div>
              <span className="small-select">
                {filteredDecisions.length} record(s)
              </span>
            </div>

            {filteredDecisions.length > 0 ? (
              <div className="history-list">
                {filteredDecisions.slice(0, 8).map((d) => (
                  <button
                    type="button"
                    key={d.id}
                    className="history-row"
                    onClick={() => setSelectedDecision(selectedDecision?.id === d.id ? null : d)}
                  >
                    <div className="history-row-main">
                      <div>
                        <strong>{d.itemName}</strong>
                        <span className="history-meta">
                          {formatCurrency(d.purchaseAmount)} · {d.paymentMethod}
                          {d.createdAt ? ` · ${d.createdAt.slice(0, 10)}` : ""}
                        </span>
                      </div>
                      <span
                        className={`verdict-badge verdict-${d.finalRecommendation
                          .toLowerCase()
                          .replace(/\s+/g, "-")}`}
                      >
                        {d.finalRecommendation}
                      </span>
                    </div>
                    {selectedDecision?.id === d.id && (
                      <div className="history-detail">
                        <p>{d.explanationText}</p>
                        <div className="history-detail-meta">
                          <span>Validator: <strong>{d.validatorStatus}</strong></span>
                          {d.maxSafePurchase !== undefined && (
                            <span>Max Safe: <strong>{formatCurrency(d.maxSafePurchase)}</strong></span>
                          )}
                          {parseJsonStringArray(d.triggeredRules).length > 0 && (
                            <span>Rules: <strong>{parseJsonStringArray(d.triggeredRules).join(", ")}</strong></span>
                          )}
                        </div>
                      </div>
                    )}
                  </button>
                ))}
              </div>
            ) : (
              <p className="goals-empty">
                No purchase decisions recorded yet. Run an analysis above to save your first audit trail!
              </p>
            )}
          </div>

          <div className="panel history-panel">
            <div className="panel-heading">
              <div className="heading-left">
                <ChartColumn className="heading-icon" size={22} />
                Tracked Expenses
              </div>
              <button
                type="button"
                className="small-action-btn"
                onClick={() => setExpenseModalOpen(true)}
              >
                <Plus size={14} /> Log Expense
              </button>
            </div>

            {filteredExpenses.length > 0 ? (
              <div className="history-list">
                {filteredExpenses.slice(0, 8).map((exp, idx) => (
                  <div className="expense-row" key={exp.id ?? idx}>
                    <div>
                      <strong>{exp.category}</strong>
                      <span className="history-meta">
                        {exp.description || "Expense"} · {exp.expenseDate}
                      </span>
                    </div>
                    <div className="expense-row-right">
                      <strong>{formatCurrency(exp.amount)}</strong>
                      <button
                        type="button"
                        className="icon-delete-btn"
                        aria-label={`Delete ${exp.category} expense`}
                        onClick={() => handleDeleteExpense(exp)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="goals-empty">
                No individual expenses logged yet. Click &quot;Log Expense&quot; to record daily spending.
              </p>
            )}
          </div>
        </section>

        <footer className="dashboard-footer">
          FinSafe © 2026 · Plan Smart. Spend Safe.
        </footer>

      </section>

      {/* GOALS MODAL (FULL CRUD) */}

      {goalsModalOpen && (
        <div
          className="goals-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="goals-modal-title"
          onClick={() => setGoalsModalOpen(false)}
        >
          <div
            className="goals-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="goals-modal-header">
              <div className="goals-modal-title-group">
                <Target size={22} color="#103c32" />
                <div>
                  <h2 id="goals-modal-title">All Savings Goals</h2>
                  <p>
                    Total Target: <strong>{formatCurrency(targetAmount)}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                className="goals-modal-close"
                onClick={() => setGoalsModalOpen(false)}
                aria-label="Close goals modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="goals-modal-list">
              {goalsLoading ? (
                <p className="goals-empty">Loading goals from Supabase...</p>
              ) : detailedGoals.length > 0 ? (
                detailedGoals.map((g, idx) => {
                  const pct =
                    g.targetAmount > 0
                      ? Math.min(100, Math.round((g.savedAmount / g.targetAmount) * 100))
                      : 0;
                  return (
                    <div className="goals-modal-item" key={`${g.id ?? g.name}-${idx}`}>
                      <div className="goals-modal-item-top">
                        <div className="goals-modal-item-left">
                          <div
                            className="goal-image"
                            style={{ backgroundImage: `url(${getGoalImage(g.name)})` }}
                          />
                          <div>
                            <strong>{g.name}</strong>
                            <div className="goals-modal-meta">
                              <span>Priority: {g.priority}</span>
                              {g.targetDate && <span>Target Date: {g.targetDate}</span>}
                            </div>
                          </div>
                        </div>
                        <div className="goals-modal-amounts">
                          <strong>{formatCurrency(g.targetAmount)}</strong>
                          <span>Saved: {formatCurrency(g.savedAmount)} ({pct}%)</span>
                        </div>
                      </div>
                      <div className="goals-progress-track">
                        <div
                          className="goals-progress-fill"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      <div className="goals-modal-actions">
                        <button
                          type="button"
                          className="small-action-btn"
                          onClick={() => handleBoostGoalSavings(g, 5000)}
                          disabled={g.savedAmount >= g.targetAmount}
                        >
                          <Plus size={12} /> ₹5,000 Saved
                        </button>
                        <button
                          type="button"
                          className="icon-delete-btn"
                          aria-label={`Delete ${g.name}`}
                          onClick={() => handleDeleteGoal(g, idx)}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <p className="goals-empty">
                  No goals saved yet. Add your first savings goal below.
                </p>
              )}
            </div>

            <form className="goals-add-form" onSubmit={handleCreateGoal}>
              <h3>Add New Savings Goal</h3>
              <div className="goals-add-grid">
                <input
                  type="text"
                  placeholder="Goal name (e.g. Emergency Fund)"
                  value={newGoalName}
                  onChange={(e) => setNewGoalName(e.target.value)}
                  required
                />
                <input
                  type="number"
                  min={1}
                  placeholder="Target amount (₹)"
                  value={newGoalTarget}
                  onChange={(e) => setNewGoalTarget(e.target.value)}
                  required
                />
                <input
                  type="number"
                  min={0}
                  placeholder="Saved so far (₹)"
                  value={newGoalSaved}
                  onChange={(e) => setNewGoalSaved(e.target.value)}
                />
                <input
                  type="date"
                  value={newGoalDate}
                  onChange={(e) => setNewGoalDate(e.target.value)}
                  aria-label="Target date"
                />
                <select
                  value={newGoalPriority}
                  onChange={(e) => setNewGoalPriority(e.target.value)}
                  aria-label="Priority"
                >
                  <option value="HIGH">HIGH Priority</option>
                  <option value="MEDIUM">MEDIUM Priority</option>
                  <option value="LOW">LOW Priority</option>
                </select>
                <button
                  type="submit"
                  className="primary-button"
                  disabled={goalSaving}
                >
                  {goalSaving ? "Saving..." : "Add Goal"}
                </button>
              </div>
              {goalError && (
                <p className="analyzer-message analyzer-error" role="alert">
                  {goalError}
                </p>
              )}
            </form>
          </div>
        </div>
      )}

      {/* LOG EXPENSE MODAL */}

      {expenseModalOpen && (
        <div
          className="goals-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="expense-modal-title"
          onClick={() => setExpenseModalOpen(false)}
        >
          <div className="goals-modal" onClick={(e) => e.stopPropagation()}>
            <div className="goals-modal-header">
              <div className="goals-modal-title-group">
                <ChartColumn size={22} color="#103c32" />
                <div>
                  <h2 id="expense-modal-title">Track Expense</h2>
                  <p>Log a daily expense to refine cash-flow forecasting and spending stats.</p>
                </div>
              </div>
              <button
                type="button"
                className="goals-modal-close"
                onClick={() => setExpenseModalOpen(false)}
                aria-label="Close expense modal"
              >
                <X size={18} />
              </button>
            </div>

            <form className="goals-add-form" style={{ borderTop: "none", paddingTop: 0 }} onSubmit={handleLogExpense}>
              <div className="goals-add-grid">
                <label className="profile-field">
                  <span>Category</span>
                  <select value={expenseCategory} onChange={(e) => setExpenseCategory(e.target.value)}>
                    <option value="Groceries">Groceries</option>
                    <option value="Rent">Rent</option>
                    <option value="Utilities">Utilities</option>
                    <option value="Entertainment">Entertainment</option>
                    <option value="Healthcare">Healthcare</option>
                    <option value="Shopping">Shopping</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
                <label className="profile-field">
                  <span>Amount (₹)</span>
                  <input
                    type="number"
                    min={1}
                    placeholder="e.g. 2500"
                    value={expenseAmount}
                    onChange={(e) => setExpenseAmount(e.target.value)}
                    required
                  />
                </label>
                <label className="profile-field">
                  <span>Date</span>
                  <input
                    type="date"
                    value={expenseDate}
                    onChange={(e) => setExpenseDate(e.target.value)}
                    required
                  />
                </label>
                <label className="profile-field">
                  <span>Description</span>
                  <input
                    type="text"
                    placeholder="e.g. Monthly groceries"
                    value={expenseDesc}
                    onChange={(e) => setExpenseDesc(e.target.value)}
                  />
                </label>
              </div>
              <div className="profile-modal-actions">
                <button type="button" className="goals-modal-cancel" onClick={() => setExpenseModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="primary-button" disabled={expenseSaving}>
                  {expenseSaving ? "Saving..." : "Save Expense"}
                </button>
              </div>
              {expenseError && (
                <p className="analyzer-message analyzer-error" role="alert">
                  {expenseError}
                </p>
              )}
            </form>
          </div>
        </div>
      )}

      {/* HELP & SAFETY VALIDATOR GUIDE MODAL */}

      {helpModalOpen && (
        <div
          className="goals-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="help-modal-title"
          onClick={() => setHelpModalOpen(false)}
        >
          <div className="goals-modal" onClick={(e) => e.stopPropagation()}>
            <div className="goals-modal-header">
              <div className="goals-modal-title-group">
                <CircleHelp size={22} color="#103c32" />
                <div>
                  <h2 id="help-modal-title">FinSafe V1–V9 Safety Rules & Guide</h2>
                  <p>How FinSafe combines ML forecasting with deterministic safety guardrails.</p>
                </div>
              </div>
              <button
                type="button"
                className="goals-modal-close"
                onClick={() => setHelpModalOpen(false)}
                aria-label="Close help modal"
              >
                <X size={18} />
              </button>
            </div>
            <div className="help-rules-grid">
              {VALIDATOR_RULES_GUIDE.map((rule) => (
                <div className="help-rule-card" key={rule.code}>
                  <span className="validator-pill">{rule.code}</span>
                  <div>
                    <strong>{rule.title}</strong>
                    <p>{rule.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SETTINGS MODAL (1. ACCOUNT, 2. APPEARANCE) */}

      {settingsModalOpen && (
        <div
          className="goals-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="settings-modal-title"
          onClick={() => setSettingsModalOpen(false)}
        >
          <div className="goals-modal" onClick={(e) => e.stopPropagation()}>
            <div className="goals-modal-header">
              <div className="goals-modal-title-group">
                <Settings size={22} color="var(--forest)" />
                <div>
                  <h2 id="settings-modal-title">Settings</h2>
                  <p>Manage your Account credentials and Appearance theme.</p>
                </div>
              </div>
              <button
                type="button"
                className="goals-modal-close"
                onClick={() => setSettingsModalOpen(false)}
                aria-label="Close settings modal"
              >
                <X size={18} />
              </button>
            </div>

            <div className="settings-tabs" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={settingsTab === "account"}
                className={`settings-tab ${settingsTab === "account" ? "active" : ""}`}
                onClick={() => setSettingsTab("account")}
              >
                <User size={15} />
                1. Account
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={settingsTab === "appearance"}
                className={`settings-tab ${settingsTab === "appearance" ? "active" : ""}`}
                onClick={() => setSettingsTab("appearance")}
              >
                {theme === "dark" ? <Moon size={15} /> : <Sun size={15} />}
                2. Appearance
              </button>
            </div>

            {settingsTab === "account" ? (
              <form className="goals-add-form" style={{ borderTop: "none", paddingTop: 0 }} onSubmit={handleUpdateAccount}>
                <div className="goals-add-grid">
                  <label className="profile-field">
                    <span>Username (Full Name)</span>
                    <input
                      type="text"
                      value={accountForm.fullName}
                      onChange={(e) => setAccountForm((p) => ({ ...p, fullName: e.target.value }))}
                      placeholder="Enter username"
                      required
                    />
                  </label>
                  <label className="profile-field">
                    <span>Email Address</span>
                    <input
                      type="email"
                      value={accountForm.email}
                      onChange={(e) => setAccountForm((p) => ({ ...p, email: e.target.value }))}
                      placeholder="Enter email address"
                      required
                    />
                  </label>
                </div>

                <div className="settings-password-section">
                  <div className="settings-section-label">
                    <Lock size={14} />
                    <span>Change Password (leave blank to keep current password)</span>
                  </div>
                  <div className="goals-add-grid">
                    <label className="profile-field">
                      <span>Current Password</span>
                      <input
                        type="password"
                        value={accountForm.currentPassword}
                        onChange={(e) => setAccountForm((p) => ({ ...p, currentPassword: e.target.value }))}
                        placeholder="Current password"
                      />
                    </label>
                    <label className="profile-field">
                      <span>New Password</span>
                      <input
                        type="password"
                        value={accountForm.newPassword}
                        onChange={(e) => setAccountForm((p) => ({ ...p, newPassword: e.target.value }))}
                        placeholder="Min 6 characters"
                      />
                    </label>
                    <label className="profile-field">
                      <span>Confirm New Password</span>
                      <input
                        type="password"
                        value={accountForm.confirmPassword}
                        onChange={(e) => setAccountForm((p) => ({ ...p, confirmPassword: e.target.value }))}
                        placeholder="Re-enter new password"
                      />
                    </label>
                  </div>
                </div>

                <div className="profile-modal-actions">
                  <button
                    type="button"
                    className="goals-modal-cancel"
                    onClick={() => setSettingsModalOpen(false)}
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="primary-button"
                    disabled={accountSaving}
                  >
                    {accountSaving ? "Updating..." : "Save Account Changes"}
                  </button>
                </div>

                {accountError && (
                  <p className="analyzer-message analyzer-error" role="alert">
                    {accountError}
                  </p>
                )}
                {accountSuccess && (
                  <p className="analyzer-message" role="status">
                    {accountSuccess}
                  </p>
                )}
              </form>
            ) : (
              <div className="appearance-panel">
                <p className="appearance-subtitle">
                  Choose between Light and Dark mode for your FinSafe workspace.
                </p>
                <div className="appearance-options">
                  <button
                    type="button"
                    className={`appearance-card ${theme === "light" ? "selected" : ""}`}
                    onClick={() => handleChangeTheme("light")}
                  >
                    <div className="appearance-icon light-icon">
                      <Sun size={22} />
                    </div>
                    <div>
                      <strong>Light Mode</strong>
                      <span>Bright mint &amp; ivory daytime theme</span>
                    </div>
                  </button>
                  <button
                    type="button"
                    className={`appearance-card ${theme === "dark" ? "selected" : ""}`}
                    onClick={() => handleChangeTheme("dark")}
                  >
                    <div className="appearance-icon dark-icon">
                      <Moon size={22} />
                    </div>
                    <div>
                      <strong>Dark Mode</strong>
                      <span>Deep forest slate low-glare theme</span>
                    </div>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* UPDATE PROFILE MODAL */}

      {profileModalOpen && (
        <div
          className="goals-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-labelledby="profile-modal-title"
          onClick={() => setProfileModalOpen(false)}
        >
          <div
            className="goals-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="goals-modal-header">
              <div className="goals-modal-title-group">
                <User size={22} color="#103c32" />
                <div>
                  <h2 id="profile-modal-title">Update Financial Profile</h2>
                  <p>Changes update your dashboard and Supabase records immediately.</p>
                </div>
              </div>
              <button
                type="button"
                className="goals-modal-close"
                onClick={() => setProfileModalOpen(false)}
                aria-label="Close profile modal"
              >
                <X size={18} />
              </button>
            </div>

            {profileLoading ? (
              <p className="goals-empty">Loading your profile from Supabase...</p>
            ) : (
              <form className="goals-add-form" style={{ borderTop: "none", paddingTop: 0 }} onSubmit={handleUpdateProfile}>
                <div className="goals-add-grid">
                  <label className="profile-field">
                    <span>Full Name</span>
                    <input
                      type="text"
                      value={profileForm.fullName}
                      onChange={(e) => setProfileForm((p) => ({ ...p, fullName: e.target.value }))}
                      required
                    />
                  </label>
                  <label className="profile-field">
                    <span>Age</span>
                    <input
                      type="number"
                      min={18}
                      max={120}
                      value={profileForm.age}
                      onChange={(e) => setProfileForm((p) => ({ ...p, age: e.target.value }))}
                    />
                  </label>
                  <label className="profile-field">
                    <span>Occupation</span>
                    <input
                      type="text"
                      value={profileForm.occupation}
                      onChange={(e) => setProfileForm((p) => ({ ...p, occupation: e.target.value }))}
                    />
                  </label>
                  <label className="profile-field">
                    <span>Employment Status</span>
                    <select
                      value={profileForm.employmentStatus}
                      onChange={(e) => setProfileForm((p) => ({ ...p, employmentStatus: e.target.value }))}
                    >
                      <option value="FULL_TIME">Full-Time</option>
                      <option value="PART_TIME">Part-Time</option>
                      <option value="FREELANCE">Freelance</option>
                      <option value="STUDENT">Student</option>
                      <option value="BUSINESS">Business</option>
                    </select>
                  </label>
                  <label className="profile-field">
                    <span>Current Balance (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={profileForm.currentBalance}
                      onChange={(e) => setProfileForm((p) => ({ ...p, currentBalance: e.target.value }))}
                      required
                    />
                  </label>
                  <label className="profile-field">
                    <span>Monthly Income (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={profileForm.monthlyIncome}
                      onChange={(e) => setProfileForm((p) => ({ ...p, monthlyIncome: e.target.value }))}
                      required
                    />
                  </label>
                  <label className="profile-field">
                    <span>Monthly Expenses (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={profileForm.monthlyExpenses}
                      onChange={(e) => setProfileForm((p) => ({ ...p, monthlyExpenses: e.target.value }))}
                      required
                    />
                  </label>
                  <label className="profile-field">
                    <span>Monthly EMI (₹)</span>
                    <input
                      type="number"
                      min={0}
                      value={profileForm.monthlyEmi}
                      onChange={(e) => setProfileForm((p) => ({ ...p, monthlyEmi: e.target.value }))}
                    />
                  </label>
                </div>

                <div className="profile-modal-actions">
                  <button
                    type="button"
                    className="goals-modal-cancel"
                    onClick={() => setProfileModalOpen(false)}
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="primary-button"
                    disabled={profileSaving}
                  >
                    {profileSaving ? "Saving..." : "Save Profile"}
                  </button>
                </div>

                {profileError && (
                  <p className="analyzer-message analyzer-error" role="alert">
                    {profileError}
                  </p>
                )}
                {profileSuccess && (
                  <p className="analyzer-message" role="status">
                    {profileSuccess}
                  </p>
                )}
              </form>
            )}
          </div>
        </div>
      )}

    </main>
  );
}
