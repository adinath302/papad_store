"use client";

import Link from "next/link";
import { startTransition, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  User,
  Mail,
  Shield,
  LogOut,
  MapPin,
  Package,
  Plus,
  ChevronRight,
  Edit3,
  Save,
  X,
  Phone,
  Home,
  Clock,
  CreditCard,
  ShoppingBag,
  Search,
  Truck,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { SkeletonProfile, SkeletonAddresses, SkeletonOrders } from "@/components/Skeleton/Skeleton";
import { fetchCsrf } from "@/lib/csrf-client";

type UserDetails = {
  id: string;
  name?: string | null;
  email?: string | null;
  role?: string | null;
  isAdmin?: boolean;
  createdAt?: string;
};

type Address = {
  id: string;
  fullName: string;
  phone: string;
  address1: string;
  address2?: string | null;
  city: string;
  state: string;
  pincode: string;
  saveAddress: boolean;
};

type OrderItem = {
  id: string;
  quantity: number;
  product: { id: string; name: string };
};

type Order = {
  id: string;
  status: string;
  totalAmount: number;
  createdAt: string;
  trackingId: string | null;
  orderitem: OrderItem[];
};

type TrackedOrder = {
  id: string;
  status: string;
  courierName: string | null;
  trackingId: string | null;
  totalAmount: number;
  shippingCost: number;
  paymentType: string;
  fullName: string;
  createdAt: string;
  items: { name: string; quantity: number }[];
  trackingUrl: string | null;
};

const trackStatusDisplay: Record<string, { label: string; color: string }> = {
  PENDING: { label: "Pending", color: "bg-amber-50 text-amber-700 ring-1 ring-amber-200" },
  CONFIRMED: { label: "Confirmed", color: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200" },
  SHIPPED: { label: "Shipped", color: "bg-blue-50 text-blue-700 ring-1 ring-blue-200" },
  DELIVERED: { label: "Delivered", color: "bg-stone-100 text-stone-600 ring-1 ring-stone-200" },
  CANCELLED: { label: "Cancelled", color: "bg-red-50 text-red-600 ring-1 ring-red-200" },
};

const tabs = ["Account", "Addresses", "Orders", "Track Order"] as const;
type Tab = (typeof tabs)[number];

const statusColors: Record<string, string> = {
  PENDING: "bg-amber-50 text-amber-700 ring-1 ring-amber-200",
  CONFIRMED: "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200",
  SHIPPED: "bg-blue-50 text-blue-700 ring-1 ring-blue-200",
  DELIVERED: "bg-stone-100 text-stone-600 ring-1 ring-stone-200",
  CANCELLED: "bg-red-50 text-red-600 ring-1 ring-red-200",
};

function formatDate(dateStr: string) {
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function ProfilePage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [user, setUser] = useState<UserDetails | null>(null);
  const [activeTab, setActiveTab] = useState<Tab>("Account");

  const [addresses, setAddresses] = useState<Address[]>([]);
  const [addressesLoading, setAddressesLoading] = useState(false);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);

  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);

  const [editingName, setEditingName] = useState(false);
  const [newName, setNewName] = useState("");
  const [savingName, setSavingName] = useState(false);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordMsg, setPasswordMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const [addressForm, setAddressForm] = useState({
    fullName: "",
    phone: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    pincode: "",
  });
  const [savingAddress, setSavingAddress] = useState(false);

  const [trackQuery, setTrackQuery] = useState("");
  const [trackedOrders, setTrackedOrders] = useState<TrackedOrder[] | null>(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [trackError, setTrackError] = useState("");

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((data) => {
        if (!data.user) {
          router.push("/login");
          return;
        }
        setUser(data.user);
        setNewName(data.user.name || "");
        setChecking(false);
      })
      .catch(() => {
        router.push("/login");
      });
  }, [router]);

  const loadAddresses = async () => {
    setAddressesLoading(true);
    try {
      const res = await fetch("/api/address");
      if (res.ok) {
        const data = await res.json();
        setAddresses(data);
      }
    } catch {}
    setAddressesLoading(false);
  };

  const loadOrders = async () => {
    setOrdersLoading(true);
    try {
      const res = await fetch("/api/orders/user");
      if (res.ok) {
        const data = await res.json();
        setOrders(data);
      }
    } catch {}
    setOrdersLoading(false);
  };

  useEffect(() => {
    if (!checking && user) {
      startTransition(() => {
        if (activeTab === "Addresses") void loadAddresses();
        if (activeTab === "Orders") void loadOrders();
      });
    }
  }, [activeTab, checking, user]);

  const handleLogout = async () => {
    try {
      await fetchCsrf("/api/auth/logout", { method: "POST" });
    } finally {
      sessionStorage.removeItem("nav_auth");
      // Full reload so the Navbar (a client component in the root layout)
      // re-reads the cleared auth cookie and updates immediately.
      window.location.href = "/";
    }
  };

  const handleSaveName = async () => {
    setSavingName(true);
    try {
      await fetchCsrf("/api/auth/user", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: newName }),
      });
      setUser((prev) => (prev ? { ...prev, name: newName } : prev));
      setEditingName(false);
    } catch {}
    setSavingName(false);
  };

  const handleChangePassword = async () => {
    setPasswordMsg(null);
    if (!currentPassword || !newPassword) {
      setPasswordMsg({ type: "error", text: "All fields are required" });
      return;
    }
    if (newPassword.length < 6) {
      setPasswordMsg({ type: "error", text: "New password must be at least 6 characters" });
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordMsg({ type: "error", text: "New passwords do not match" });
      return;
    }
    setChangingPassword(true);
    try {
      const res = await fetchCsrf("/api/auth/user", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setPasswordMsg({ type: "error", text: data.error || "Failed to change password" });
      } else {
        setPasswordMsg({ type: "success", text: "Password changed successfully" });
        setCurrentPassword("");
        setNewPassword("");
        setConfirmPassword("");
      }
    } catch {
      setPasswordMsg({ type: "error", text: "Something went wrong" });
    }
    setChangingPassword(false);
  };

  const emptyAddressForm = {
    fullName: "",
    phone: "",
    address1: "",
    address2: "",
    city: "",
    state: "",
    pincode: "",
  };

  const resetAddressForm = () => {
    setAddressForm(emptyAddressForm);
    setEditingAddressId(null);
    setShowAddAddress(false);
  };

  const handleEditAddress = (addr: Address) => {
    setAddressForm({
      fullName: addr.fullName,
      phone: addr.phone,
      address1: addr.address1,
      address2: addr.address2 || "",
      city: addr.city,
      state: addr.state,
      pincode: addr.pincode,
    });
    setEditingAddressId(addr.id);
    setShowAddAddress(true);
  };

  const handleSaveAddress = async () => {
    setSavingAddress(true);
    try {
      if (editingAddressId) {
        await fetchCsrf("/api/address", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...addressForm, id: editingAddressId }),
        });
      } else {
        await fetchCsrf("/api/address", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...addressForm, saveAddress: true }),
        });
      }
      resetAddressForm();
      loadAddresses();
    } catch {}
    setSavingAddress(false);
  };

  const handleDeleteAddress = async (id: string) => {
    if (!window.confirm("Delete this address?")) return;
    try {
      await fetchCsrf(`/api/address?id=${id}`, { method: "DELETE" });
      loadAddresses();
    } catch {}
  };

  const handleTrackSearch = async () => {
    if (!trackQuery.trim()) return;
    setTrackLoading(true);
    setTrackError("");
    setTrackedOrders(null);
    try {
      const isOrderId = trackQuery.includes("-") || trackQuery.length > 12;
      const param = isOrderId ? `order=${trackQuery.trim()}` : `phone=${trackQuery.trim()}`;
      const res = await fetch(`/api/track?${param}`);
      const data = await res.json();
      if (data.error) {
        setTrackError(data.error);
      } else {
        setTrackedOrders(data);
      }
    } catch {
      setTrackError("Something went wrong. Please try again.");
    } finally {
      setTrackLoading(false);
    }
  };

  if (checking) {
    return <SkeletonProfile />;
  }

  return (
    <main className="min-h-screen bg-[#faf8f5] pt-28 pb-20">
      <div className="max-w-5xl mx-auto px-4 md:px-6">
        {/* Profile Header */}
        <div className="bg-white rounded-2xl border border-stone-200 p-5 md:p-8 mb-6 md:mb-8 shadow-sm">
          <div className="flex flex-col md:flex-row md:items-center gap-4 md:gap-6">
            <div className="relative">
              <div className="w-16 h-16 md:w-24 md:h-24 rounded-xl md:rounded-2xl bg-emerald-800 flex items-center justify-center text-white text-2xl md:text-4xl font-serif font-bold shadow-sm">
                {(user?.name?.[0] || user?.email?.[0] || "U").toUpperCase()}
              </div>
              {user?.isAdmin && (
                <div className="absolute -top-1 -right-1 w-6 h-6 bg-amber-400 rounded-full flex items-center justify-center shadow-sm">
                  <Shield size={12} className="text-stone-900" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl md:text-3xl font-serif text-stone-900">
                {user?.name || "Your Account"}
              </h1>
              <div className="flex items-center gap-2 text-stone-400 text-sm mt-1">
                <Mail size={14} />
                <span className="truncate">{user?.email}</span>
              </div>
              {user?.isAdmin && (
                <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 bg-amber-50 border border-amber-200 rounded-full text-amber-700 text-[11px] font-bold uppercase tracking-wider">
                  <Shield size={11} />
                  Admin
                </div>
              )}
            </div>

            <button
              onClick={handleLogout}
              className="self-start md:self-center flex items-center gap-2 px-5 py-2.5 bg-white border border-stone-200 hover:bg-red-50 hover:border-red-200 hover:text-red-600 text-stone-500 rounded-xl text-sm font-bold transition-all"
            >
              <LogOut size={15} />
              Logout
            </button>
          </div>

          {/* Quick Stats */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-3 mt-8">
            <div className="bg-stone-50 rounded-xl p-4 border border-stone-100">
              <div className="flex items-center gap-2 text-stone-400 text-xs uppercase tracking-wider font-bold mb-1">
                <Package size={13} />
                Orders
              </div>
              <p className="text-2xl font-bold text-stone-900">{orders.length}</p>
            </div>
            <div className="bg-stone-50 rounded-xl p-4 border border-stone-100">
              <div className="flex items-center gap-2 text-stone-400 text-xs uppercase tracking-wider font-bold mb-1">
                <MapPin size={13} />
                Addresses
              </div>
              <p className="text-2xl font-bold text-stone-900">{addresses.length}</p>
            </div>
            <div className="col-span-2 md:col-span-1 bg-gradient-to-br from-emerald-50 to-white rounded-xl p-4 border border-emerald-100">
              <div className="flex items-center gap-2 text-emerald-600 text-xs uppercase tracking-wider font-bold mb-1">
                <CreditCard size={13} />
                Member since
              </div>
              <p className="text-sm font-medium text-stone-600">
                {user?.createdAt ? new Date(user.createdAt).getFullYear() : new Date().getFullYear()}
              </p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex gap-2 mb-8 overflow-x-auto pb-2">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold tracking-wide transition-all whitespace-nowrap ${
                activeTab === tab
                  ? "bg-stone-900 text-white shadow-sm"
                  : "bg-white text-stone-500 hover:text-stone-800 border border-stone-200 shadow-sm"
              }`}
            >
              {tab === "Account" && <User size={15} />}
              {tab === "Addresses" && <MapPin size={15} />}
              {tab === "Orders" && <Package size={15} />}
              {tab === "Track Order" && <Truck size={15} />}
              {tab}
            </button>
          ))}
        </div>

        {/* Tab Content */}
                {activeTab === "Account" && (
          <div className="grid gap-6 md:grid-cols-2">
            {/* Profile Details */}
            <div className="bg-white rounded-2xl border border-stone-200 p-6 md:p-8 shadow-sm">
              <div className="flex items-center gap-3 mb-6">
                <div className="w-10 h-10 rounded-xl bg-stone-100 flex items-center justify-center">
                  <User size={20} className="text-stone-600" />
                </div>
                <h2 className="text-lg font-serif text-stone-900">Profile Details</h2>
              </div>
              <div className="space-y-6">
                <div>
                  <label className="text-xs font-bold tracking-widest uppercase text-stone-400">Full Name</label>
                  {editingName ? (
                    <div className="mt-1.5 flex gap-2">
                      <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)}
                        className="flex-1 border border-stone-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-white text-stone-900" />
                      <button onClick={handleSaveName} disabled={savingName}
                        className="p-2.5 bg-stone-900 text-white rounded-xl hover:bg-stone-800 transition disabled:opacity-50">
                        {savingName ? (<svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>) : (<Save size={16} />)}
                      </button>
                      <button onClick={() => { setEditingName(false); setNewName(user?.name || ""); }}
                        className="p-2.5 bg-stone-100 text-stone-600 rounded-xl hover:bg-stone-200 transition"><X size={16} /></button>
                    </div>
                  ) : (
                    <div className="mt-1.5 flex items-center gap-2">
                      <p className="text-stone-900 font-semibold">{user?.name || "Not set"}</p>
                      <button onClick={() => setEditingName(true)} className="p-1.5 text-stone-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition"><Edit3 size={14} /></button>
                    </div>
                  )}
                </div>
                <div>
                  <label className="text-xs font-bold tracking-widest uppercase text-stone-400">Email</label>
                  <div className="mt-1.5 flex items-center gap-2 text-stone-900"><Mail size={15} className="text-stone-400" /><span>{user?.email}</span></div>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              {/* Change Password */}
              <div className="bg-white rounded-2xl border border-stone-200 p-6 md:p-8 shadow-sm">
                <div className="flex items-center gap-3 mb-6">
                  <div className="w-10 h-10 rounded-xl bg-stone-100 flex items-center justify-center"><Shield size={20} className="text-stone-600" /></div>
                  <h2 className="text-lg font-serif text-stone-900">Change Password</h2>
                </div>
                <div className="space-y-4">
                  <div>
                    <label className="text-xs font-bold tracking-widest uppercase text-stone-400">Current Password</label>
                    <input type="password" value={currentPassword} onChange={(e) => setCurrentPassword(e.target.value)}
                      className="mt-1.5 w-full border border-stone-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-white text-stone-900" />
                  </div>
                  <div>
                    <label className="text-xs font-bold tracking-widest uppercase text-stone-400">New Password</label>
                    <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
                      className="mt-1.5 w-full border border-stone-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-white text-stone-900" />
                  </div>
                  <div>
                    <label className="text-xs font-bold tracking-widest uppercase text-stone-400">Confirm New Password</label>
                    <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)}
                      className="mt-1.5 w-full border border-stone-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-white text-stone-900" />
                  </div>
                  {passwordMsg && (
                    <div className={`text-sm font-medium px-4 py-3 rounded-xl ${passwordMsg.type === "success" ? "bg-emerald-50 text-emerald-700 border border-emerald-200" : "bg-red-50 text-red-700 border border-red-200"}`}>{passwordMsg.text}</div>
                  )}
                  <button onClick={handleChangePassword} disabled={changingPassword}
                    className="w-full bg-stone-900 text-white font-bold py-3 rounded-xl hover:bg-stone-800 transition text-sm disabled:opacity-50 flex items-center justify-center gap-2">
                    {changingPassword ? (<><svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" /><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" /></svg>Updating...</>) : "Update Password"}
                  </button>
                </div>
              </div>

              {/* Quick Actions */}
              {user?.isAdmin && (
                <Link href="/admin" className="flex items-center gap-4 p-5 bg-amber-50 border border-amber-200 rounded-2xl hover:shadow-sm transition-all group">
                  <div className="w-12 h-12 rounded-xl bg-amber-100 flex items-center justify-center group-hover:bg-amber-200 transition-colors"><Shield size={22} className="text-amber-800" /></div>
                  <div className="flex-1"><p className="font-bold text-stone-800 text-sm">Admin Panel</p><p className="text-xs text-amber-700 mt-0.5">Manage products, orders, and more</p></div>
                  <ChevronRight size={18} className="text-amber-500 group-hover:translate-x-1 transition-transform" />
                </Link>
              )}
              <Link href="/orders" className="flex items-center gap-4 p-5 bg-white border border-stone-200 rounded-2xl hover:shadow-sm transition-all group">
                <div className="w-12 h-12 rounded-xl bg-stone-100 flex items-center justify-center group-hover:bg-stone-200 transition-colors"><ShoppingBag size={22} className="text-stone-600" /></div>
                <div className="flex-1"><p className="font-bold text-stone-800 text-sm">All Orders</p><p className="text-xs text-stone-500 mt-0.5">View complete order history</p></div>
                <ChevronRight size={18} className="text-stone-400 group-hover:translate-x-1 transition-transform" />
              </Link>
            </div>
          </div>
        )}
        {activeTab === "Addresses" && (
          <div className="bg-white rounded-2xl border border-stone-200 p-6 md:p-8 shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-stone-100 flex items-center justify-center">
                  <MapPin size={20} className="text-stone-600" />
                </div>
                <h2 className="text-lg font-serif text-stone-900">
                  Saved Addresses
                </h2>
              </div>
              <button
                onClick={() => (showAddAddress ? resetAddressForm() : setShowAddAddress(true))}
                className="flex items-center gap-1.5 px-4 py-2 bg-stone-900 text-white rounded-xl text-xs font-bold hover:bg-stone-800 transition shadow-sm"
              >
                <Plus size={14} strokeWidth={2.5} />
                {showAddAddress ? "Cancel" : "Add Address"}
              </button>
            </div>

            {showAddAddress && (
              <div className="mb-8 p-6 bg-stone-50 border border-stone-200 rounded-xl space-y-4">
                <h3 className="text-sm font-bold text-stone-800 mb-1">
                  {editingAddressId ? "Edit Address" : "New Address"}
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    placeholder="Full Name"
                    value={addressForm.fullName}
                    onChange={(e) =>
                      setAddressForm({ ...addressForm, fullName: e.target.value })
                    }
                    className="border border-stone-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-white"
                  />
                  <input
                    placeholder="Phone"
                    value={addressForm.phone}
                    onChange={(e) =>
                      setAddressForm({ ...addressForm, phone: e.target.value })
                    }
                    className="border border-stone-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-white"
                  />
                </div>
                <input
                  placeholder="Address Line 1"
                  value={addressForm.address1}
                  onChange={(e) =>
                    setAddressForm({ ...addressForm, address1: e.target.value })
                  }
                  className="w-full border border-stone-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-white"
                />
                <input
                  placeholder="Address Line 2 (optional)"
                  value={addressForm.address2}
                  onChange={(e) =>
                    setAddressForm({ ...addressForm, address2: e.target.value })
                  }
                  className="w-full border border-stone-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-white"
                />
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input
                    placeholder="City"
                    value={addressForm.city}
                    onChange={(e) =>
                      setAddressForm({ ...addressForm, city: e.target.value })
                    }
                    className="border border-stone-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-white"
                  />
                  <input
                    placeholder="State"
                    value={addressForm.state}
                    onChange={(e) =>
                      setAddressForm({ ...addressForm, state: e.target.value })
                    }
                    className="border border-stone-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-white"
                  />
                  <input
                    placeholder="Pincode"
                    value={addressForm.pincode}
                    onChange={(e) =>
                      setAddressForm({ ...addressForm, pincode: e.target.value })
                    }
                    className="border border-stone-300 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 bg-white"
                  />
                </div>
                <button
                  onClick={handleSaveAddress}
                  disabled={savingAddress}
                  className="w-full bg-stone-900 text-white font-bold py-3 rounded-xl hover:bg-stone-800 transition text-sm disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {savingAddress ? (
                    <>
                      <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24" fill="none">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
                      </svg>
                      Saving...
                    </>
                  ) : editingAddressId ? (
                    "Update Address"
                  ) : (
                    "Save Address"
                  )}
                </button>
              </div>
            )}

            {addressesLoading ? (
              <SkeletonAddresses />
            ) : addresses.length === 0 ? (
              <div className="text-center py-16">
                <MapPin size={40} className="mx-auto text-stone-200 mb-3" />
                <p className="text-stone-500 text-sm">
                  No saved addresses yet.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="relative p-5 border border-stone-200 rounded-xl hover:border-emerald-200 hover:shadow-sm transition-all bg-white group"
                  >
                    <div className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-stone-100 flex items-center justify-center shrink-0 mt-0.5">
                        <Home size={16} className="text-stone-500" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-stone-900 text-sm">
                          {addr.fullName}
                        </p>
                        <p className="text-xs text-stone-500 mt-1 leading-relaxed">
                          {addr.address1}
                          {addr.address2 ? `, ${addr.address2}` : ""}
                          <br />
                          {addr.city}, {addr.state} &mdash; {addr.pincode}
                        </p>
                        <div className="flex items-center gap-1.5 mt-2 text-xs text-stone-400">
                          <Phone size={11} />
                          {addr.phone}
                        </div>
                        <div className="flex items-center gap-2 mt-3">
                          <button
                            onClick={() => handleEditAddress(addr)}
                            className="flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold text-stone-600 bg-stone-100 hover:bg-stone-200 rounded-lg transition"
                          >
                            <Edit3 size={11} /> Edit
                          </button>
                          <button
                            onClick={() => handleDeleteAddress(addr.id)}
                            className="flex items-center gap-1 px-3 py-1.5 text-[11px] font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-lg transition"
                          >
                            <X size={11} /> Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "Orders" && (
          <div className="bg-white rounded-2xl border border-stone-200 p-6 md:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-stone-100 flex items-center justify-center">
                <Package size={20} className="text-stone-600" />
              </div>
              <h2 className="text-lg font-serif text-stone-900">
                Order History
              </h2>
            </div>

            {ordersLoading ? (
              <SkeletonOrders />
            ) : orders.length === 0 ? (
              <div className="text-center py-16">
                <Package size={44} className="mx-auto text-stone-200 mb-3" />
                <p className="text-stone-500 text-sm mb-4">
                  No orders yet.
                </p>
                <Link
                  href="/products"
                  className="inline-flex items-center gap-2 px-6 py-3 bg-stone-900 text-white rounded-xl text-sm font-bold hover:bg-stone-800 transition shadow-sm"
                >
                  <ShoppingBag size={15} />
                  Start Shopping
                </Link>
              </div>
            ) : (
              <div className="grid gap-4">
                {orders.map((order) => (
                  <Link
                    key={order.id}
                    href={`/order-confirmation?id=${order.id}`}
                    className="block p-5 border border-stone-200 rounded-xl hover:border-emerald-200 hover:shadow-sm transition-all group"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <span
                            className={`text-[10px] font-bold tracking-wider uppercase px-2.5 py-1 rounded-full ${
                              statusColors[order.status] || "bg-stone-100 text-stone-700"
                            }`}
                          >
                            {order.status}
                          </span>
                          <span className="text-[11px] text-stone-400 font-mono">
                            #{order.id.slice(0, 8).toUpperCase()}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-x-1 gap-y-0.5">
                          {order.orderitem.map((item, idx) => (
                            <span key={item.id} className="text-sm text-stone-600">
                              {item.product.name}
                              <span className="text-stone-400"> x{item.quantity}</span>
                              {idx < order.orderitem.length - 1 && <span className="text-stone-300 mx-1">,</span>}
                            </span>
                          ))}
                        </div>
                        <div className="flex items-center gap-3 mt-3 text-xs text-stone-400">
                          <span className="flex items-center gap-1">
                            <Clock size={11} />
                            {formatDate(order.createdAt)}
                          </span>
                          <span>
                            {order.orderitem.length} item{order.orderitem.length > 1 ? "s" : ""}
                          </span>
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-lg font-bold text-stone-900">
                          ₹{order.totalAmount}
                        </p>
                        {order.trackingId && order.trackingId !== "PENDING" && (
                          <span className="text-[10px] font-bold text-emerald-700 flex items-center gap-1 justify-end mt-1">
                            <Package size={11} /> Shipped
                          </span>
                        )}
                        <ChevronRight
                          size={16}
                          className="text-stone-300 group-hover:text-emerald-600 group-hover:translate-x-1 transition-all ml-auto mt-1"
                        />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === "Track Order" && (
          <div className="bg-white rounded-2xl border border-stone-200 p-6 md:p-8 shadow-sm">
            <div className="flex items-center gap-3 mb-6">
              <div className="w-10 h-10 rounded-xl bg-stone-100 flex items-center justify-center">
                <Truck size={20} className="text-stone-600" />
              </div>
              <h2 className="text-lg font-serif text-stone-900">
                Track Your Order
              </h2>
            </div>

            <div className="mb-6">
              <div className="flex gap-3">
                <input
                  value={trackQuery}
                  onChange={(e) => setTrackQuery(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleTrackSearch()}
                  placeholder="Order ID or Phone number"
                  className="flex-1 border border-stone-200 rounded-xl px-4 py-3 outline-none focus:border-emerald-600 text-sm"
                />
                <button
                  onClick={handleTrackSearch}
                  disabled={trackLoading || !trackQuery.trim()}
                  className="px-6 py-3 bg-stone-900 text-white rounded-xl text-sm font-bold hover:bg-stone-800 transition-all disabled:opacity-40 flex items-center gap-2"
                >
                  {trackLoading ? <Loader2 size={16} className="animate-spin" /> : <Search size={16} />}
                  Search
                </button>
              </div>
              <p className="text-xs text-stone-400 mt-3">
                Enter your Order ID or the phone number used at checkout.
              </p>
            </div>

            {trackError && (
              <div className="bg-red-50 border border-red-200 text-red-700 text-sm font-medium px-5 py-4 rounded-xl mb-6">
                {trackError}
              </div>
            )}

            {trackedOrders && trackedOrders.length === 0 && !trackError && (
              <div className="text-center py-12">
                <Package size={44} className="mx-auto text-stone-200 mb-4" strokeWidth={1} />
                <p className="text-stone-500 text-sm">No orders found matching your search.</p>
              </div>
            )}

            {trackedOrders && trackedOrders.map((order) => {
              const statusInfo = trackStatusDisplay[order.status] || trackStatusDisplay.PENDING;
              return (
                <div key={order.id} className="border border-stone-200 rounded-xl overflow-hidden mb-4">
                  <div className="p-5">
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <p className="text-xs text-stone-400 font-mono">#{order.id.slice(0, 12).toUpperCase()}</p>
                        <p className="text-sm text-stone-600 mt-0.5">{order.fullName}</p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-[11px] font-bold ${statusInfo.color}`}>{statusInfo.label}</span>
                    </div>

                    <div className="space-y-2 mb-4">
                      {order.items.map((item, i) => (
                        <div key={i} className="flex items-center justify-between text-sm py-2 border-b border-stone-100 last:border-0">
                          <span className="text-stone-700">{item.name}</span>
                          <span className="text-stone-400 text-xs">x{item.quantity}</span>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-4 text-sm bg-stone-50 rounded-xl p-4 mb-4">
                      <div>
                        <p className="text-[10px] text-stone-400 uppercase tracking-wider font-bold">Payment</p>
                        <p className="text-stone-800 font-medium mt-0.5">{order.paymentType === "COD" ? "Cash on Delivery" : order.paymentType}</p>
                      </div>
                      <div className="text-right">
                        <p className="text-[10px] text-stone-400 uppercase tracking-wider font-bold">Total</p>
                        <p className="text-stone-800 font-bold mt-0.5">₹{order.totalAmount}</p>
                      </div>
                    </div>

                    {order.trackingId && order.trackingId !== "PENDING" && (
                      <div className="border border-stone-200 rounded-xl p-4">
                        <div className="flex items-center justify-between">
                          <div>
                            <p className="text-[10px] text-stone-400 uppercase tracking-wider font-bold">Courier</p>
                            <p className="text-sm font-medium text-stone-800 mt-0.5">{order.courierName || "—"}</p>
                            <p className="text-xs text-stone-500 font-mono mt-1">{order.trackingId}</p>
                          </div>
                          {order.trackingUrl ? (
                            <a href={order.trackingUrl} target="_blank" rel="noopener noreferrer"
                              className="flex items-center gap-1.5 px-4 py-2.5 bg-stone-900 text-white rounded-xl text-xs font-bold hover:bg-stone-800 transition-all">
                              Track Now <ExternalLink size={13} />
                            </a>
                          ) : (
                            <span className="text-xs text-stone-400">No tracking URL available</span>
                          )}
                        </div>
                      </div>
                    )}

                    {(!order.trackingId || order.trackingId === "PENDING") && order.status !== "DELIVERED" && order.status !== "CANCELLED" && (
                      <div className="flex items-center gap-2 text-xs text-amber-600 bg-amber-50 rounded-xl px-4 py-3">
                        <Package size={14} />
                        Order is being processed. Tracking will appear here once shipped.
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
