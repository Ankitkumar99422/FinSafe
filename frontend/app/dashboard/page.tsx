
"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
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
} from "lucide-react";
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

type GoalItem = {
  name: string;
  image: string;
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

type AnalyzeResult = {
  decisionId?: number;
  item: string;
  price: number;
  finalRecommendation: string;
  candidateRecommendation?: string;
  validatorStatus: string;
  balanceBeforePurchase?: number;
  projectedBalanceTypical?: number;
  projectedBalanceBadCase?: number;
  maxSafePurchase?: number;
  triggeredRules?: string[];
  reasons?: string[];
  explanation: string;
  isLocalPreview?: boolean;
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
    .replace(/\b(worth|for|of|costing|around|about|rs\.?|inr)\b/gi, " ")
    .replace(/[₹]/g, " ")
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
  const minSafetyBuffer = 10000;
  const badCaseExpenses = expenses * 1.25;
  const projectedTypical = balance + income - expenses - emi;
  const projectedBadCase = balance + income - badCaseExpenses - emi;
  const maxSafePurchase = Math.max(projectedBadCase - minSafetyBuffer, 0);

  const hasCash = balance >= price;
  const bufferPreserved = projectedBadCase - price >= minSafetyBuffer;
  const sixMonthEmi = price / 6;

  let candidate = "Not Recommended";
  if (hasCash && bufferPreserved) {
    candidate = "Buy Now";
  } else if (income > 0 && (emi + sixMonthEmi) / income <= 0.4) {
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
    reasons.push(`Current balance (${formatCurrency(balance)}) is insufficient for upfront purchase.`);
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

  return {
    item,
    price,
    finalRecommendation: finalRec,
    candidateRecommendation: candidate,
    validatorStatus,
    balanceBeforePurchase: balance,
    projectedBalanceTypical: projectedTypical,
    projectedBalanceBadCase: projectedBadCase,
    maxSafePurchase,
    triggeredRules,
    reasons,
    explanation,
    isLocalPreview: true,
  };
}

// DASHBOARD

export default function Dashboard() {
  const router = useRouter();
  const profileMenuRef = useRef<HTMLDivElement | null>(null);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);

  const [purchase, setPurchase] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeResult, setAnalyzeResult] = useState<AnalyzeResult | null>(null);
  const [analyzeError, setAnalyzeError] = useState("");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [showBalance, setShowBalance] = useState(true);

  const [user, setUser] = useState<UserData>({});
  const [onboarding, setOnboarding] = useState<OnboardingData>({});
  const [isLoaded, setIsLoaded] = useState(false);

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

  // LOAD SAVED USER DATA

  useEffect(() => {
    try {
      const savedUser = localStorage.getItem("finsafe_user");
      const savedOnboarding = localStorage.getItem(
        "finsafe_onboarding"
      );

      if (savedUser) {
        setUser(JSON.parse(savedUser));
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

      // Check for live Supabase sync via Java Spring Boot backend
      const token = localStorage.getItem("finsafe_token");
      if (token) {
        fetch(`${API_BASE_URL}/api/dashboard`, {
          headers: { Authorization: `Bearer ${token}` },
        })
          .then((res) => (res.ok ? res.json() : null))
          .then((dashData) => {
            if (dashData) {
              setUser((prev: any) => ({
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
              setOnboarding((prev: any) => ({
                ...prev,
                finances: {
                  monthlyIncome: dashData.monthlyIncome,
                  currentBalance: dashData.currentBalance,
                  monthlyExpenses: dashData.monthlyExpenses,
                  monthlyEmi: dashData.monthlyEmi,
                },
                goals: syncedGoals.length > 0
                  ? syncedGoals.map((g) => g.name)
                  : prev?.goals || [],
                targetAmount: summedTarget > 0 ? summedTarget : prev?.targetAmount,
              }));
            }
          })
          .catch((err) => console.warn("Live dashboard sync error:", err));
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

  // USER DETAILS

  const userName =
    user.name || user.fullName || "User";

  const firstName = userName.trim().split(/\s+/)[0];

  const initials = getInitials(userName);

  // FINANCIAL DETAILS

  const finances = onboarding.finances || {};

  const monthlyIncome = Number(finances.monthlyIncome) || 0;

  const currentBalance = Number(finances.currentBalance) || 0;

  const monthlyExpenses = Number(finances.monthlyExpenses) || 0;

  const monthlyEmi = Number(finances.monthlyEmi) || 0;

  const monthlySurplus =
    monthlyIncome - monthlyExpenses - monthlyEmi;

  const savingsGoals = onboarding.goals || [];

  const targetAmount = Number(onboarding.targetAmount) || 0;

  const targetTimeline = onboarding.targetTimeline || "";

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

  // PURCHASE ANALYZER

  async function handleAnalyze(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setAnalyzeError("");
    setAnalyzeResult(null);

    const parsed = parsePurchaseInput(purchase);
    if (!parsed) {
      setAnalyzeError('Please include a purchase price, e.g. "Laptop worth 80000" or "Phone 25k".');
      return;
    }

    const token = localStorage.getItem("finsafe_token");
    if (!token) {
      // 1-click demo persona or offline user -> run identical safety checks locally as preview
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
          item: parsed.item,
          price: parsed.price,
          paymentMethod: "UPFRONT",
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

  // GOALS MODAL & SUPABASE SYNC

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
        const next = {
          ...prev,
          goals: updated.map((g) => g.name),
          targetAmount: total,
        };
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
                    openProfileModal();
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

          <div className="search-box">
            <Search size={20} />
            <input placeholder="Search anything..." />
          </div>

          <div className="profile-area">

            <button
              className="icon-button"
              aria-label="Notifications"
            >
              <Bell size={22} />
              <span className="notification-dot" />
            </button>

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
                    ? formatCurrency(currentBalance)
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

              <div className="stat-divider" />

              <div className="stat-item">

                <div className="stat-label">
                  Monthly Income
                </div>

                <div className="stat-value">
                  {formatCurrency(monthlyIncome)}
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

            {/* SPENDING OVERVIEW */}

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

                <div className="donut-chart">
                  <div className="donut-inner">
                    <strong>
                      {formatCurrency(monthlyExpenses)}
                    </strong>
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
                      Monthly Income
                    </span>

                    <strong>
                      {formatCurrency(monthlyIncome)}
                    </strong>
                  </div>

                </div>

              </div>

              <div className="spending-footer">
                <span className="green-pill">
                  <TrendingDown size={14} />
                  Your monthly spending
                </span>
              </div>

            </div>

            {/* FINANCIAL HEALTH / CASH FLOW */}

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

                <div className="health-gauge" />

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
                      Added to your savings plan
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

          {/* PURCHASE ANALYZER */}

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
                  Purchase Analyzer
                </span>

              </div>

            </div>

            <p className="analyzer-description">
              Check if your desired purchase is financially safe.
            </p>

            <form
              className="analyzer-form"
              onSubmit={handleAnalyze}
            >

              <ShoppingCart
                size={19}
                color="#426f5c"
              />

              <input
                value={purchase}
                onChange={(e) => {
                  setPurchase(e.target.value);
                  setAnalyzeError("");
                }}
                placeholder="e.g. Laptop worth ₹80,000"
                aria-label="Enter your desired purchase"
              />

              <button
                type="submit"
                className="primary-button"
                disabled={isAnalyzing}
              >
                {isAnalyzing ? "Analyzing..." : "Analyze"} <ArrowRight size={15} />
              </button>

            </form>

            {analyzeError && (
              <p className="analyzer-message analyzer-error" role="alert">
                {analyzeError}
              </p>
            )}

            {analyzeResult && (
              <div className="analyzer-result-card" role="status">
                <div className="analyzer-result-header">
                  <span
                    className={`verdict-badge verdict-${analyzeResult.finalRecommendation
                      .toLowerCase()
                      .replace(/\s+/g, "-")}`}
                  >
                    {analyzeResult.finalRecommendation}
                  </span>
                  <span className="validator-pill">
                    Validator: {analyzeResult.validatorStatus}
                  </span>
                  {analyzeResult.isLocalPreview && (
                    <span className="preview-pill">Demo Preview</span>
                  )}
                </div>

                <p className="analyzer-result-text">
                  {analyzeResult.explanation}
                </p>

                <div className="analyzer-result-metrics">
                  <span>
                    Max Safe Purchase:{" "}
                    <strong>{formatCurrency(analyzeResult.maxSafePurchase ?? 0)}</strong>
                  </span>
                  {analyzeResult.projectedBalanceBadCase !== undefined && (
                    <span>
                      Bad-Case Balance:{" "}
                      <strong>{formatCurrency(analyzeResult.projectedBalanceBadCase)}</strong>
                    </span>
                  )}
                  {analyzeResult.triggeredRules && analyzeResult.triggeredRules.length > 0 && (
                    <span>
                      Rules: <strong>{analyzeResult.triggeredRules.join(", ")}</strong>
                    </span>
                  )}
                </div>
              </div>
            )}

            <div className="suggestions">

              Popular Suggestions:

              <div className="suggestion-list">

                {suggestions.map((item) => {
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
                      }}
                    >
                      <Icon size={14} />
                      {item.name}
                    </button>
                  );
                })}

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
                <strong>Monthly Income</strong>
                <p>
                  {formatCurrency(monthlyIncome)}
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
                    icon: ChartColumn,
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

        <footer className="dashboard-footer">
          FinSafe © 2026 · Plan Smart. Spend Safe.
        </footer>

      </section>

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
