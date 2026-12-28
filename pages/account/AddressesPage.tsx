import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
    MapPin,
    Plus,
    Edit2,
    Trash2,
    Loader,
    CheckCircle,
    AlertCircle,
    Home,
    Building,
    X,
    Star,
} from "lucide-react";
import { useAuth } from "../../contexts/AuthContext";
import { doc, getDoc, setDoc } from "firebase/firestore";
import { db } from "../../services/firebase";
import { decryptName, decryptPhone } from "../../services/encryption";
import PhoneInput from "../../components/ui/PhoneInput";

interface Address {
    id: string;
    label: string;
    type: "home" | "work" | "other";
    fullName: string;
    phone: string;
    addressLine1: string;
    addressLine2?: string;
    city: string;
    state: string;
    zipCode: string;
    country: string;
    isDefault: boolean;
}

const emptyAddress: Omit<Address, "id"> = {
    label: "",
    type: "home",
    fullName: "",
    phone: "",
    addressLine1: "",
    addressLine2: "",
    city: "",
    state: "",
    zipCode: "",
    country: "United States",
    isDefault: false,
};

export default function AddressesPage() {
    const { user, userProfile } = useAuth();
    const [addresses, setAddresses] = useState<Address[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [success, setSuccess] = useState<string | null>(null);

    // Modal state
    const [showModal, setShowModal] = useState(false);
    const [editingAddress, setEditingAddress] = useState<Address | null>(null);
    const [formData, setFormData] = useState<Omit<Address, "id">>(emptyAddress);

    useEffect(() => {
        loadAddresses();
    }, [user]);

    const loadAddresses = async () => {
        if (!user) return;
        try {
            setLoading(true);
            const addressDoc = await getDoc(doc(db, "user_addresses", user.uid));
            if (addressDoc.exists()) {
                setAddresses(addressDoc.data().addresses || []);
            }
        } catch (err) {
            console.error("Failed to load addresses:", err);
            setError("Unable to load addresses.");
        } finally {
            setLoading(false);
        }
    };

    const saveAddresses = async (newAddresses: Address[]) => {
        if (!user) return;
        try {
            setSaving(true);
            await setDoc(doc(db, "user_addresses", user.uid), {
                addresses: newAddresses,
                updatedAt: new Date().toISOString(),
            });
            setAddresses(newAddresses);
        } catch (err) {
            throw err;
        } finally {
            setSaving(false);
        }
    };

    const openAddModal = () => {
        setEditingAddress(null);
        setFormData({
            ...emptyAddress,
            fullName: decryptName(userProfile?.name) || "",
            phone: decryptPhone(userProfile?.phone) || "",
        });
        setShowModal(true);
    };

    const openEditModal = (address: Address) => {
        setEditingAddress(address);
        setFormData({
            label: address.label,
            type: address.type,
            fullName: address.fullName,
            phone: address.phone,
            addressLine1: address.addressLine1,
            addressLine2: address.addressLine2 || "",
            city: address.city,
            state: address.state,
            zipCode: address.zipCode,
            country: address.country,
            isDefault: address.isDefault,
        });
        setShowModal(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError(null);

        const savedFormData = { ...formData };

        try {
            let newAddresses: Address[];

            if (editingAddress) {
                // Update existing
                newAddresses = addresses.map((addr) =>
                    addr.id === editingAddress.id
                        ? { ...savedFormData, id: addr.id }
                        : savedFormData.isDefault
                        ? { ...addr, isDefault: false }
                        : addr
                );

                // If no address is default after edit, make the first one default
                if (newAddresses.length > 0 && !newAddresses.some((a) => a.isDefault)) {
                    newAddresses[0].isDefault = true;
                }
            } else {
                // Add new
                const newAddress: Address = {
                    ...savedFormData,
                    id: Date.now().toString(),
                };

                // If this is the first address or marked as default, update others
                if (savedFormData.isDefault || addresses.length === 0) {
                    newAddresses = [
                        { ...newAddress, isDefault: true },
                        ...addresses.map((a) => ({ ...a, isDefault: false })),
                    ];
                } else {
                    newAddresses = [...addresses, newAddress];
                }
            }

            await saveAddresses(newAddresses);
            setSuccess(editingAddress ? "Address updated!" : "Address added!");
            setShowModal(false);
            setTimeout(() => setSuccess(null), 3000);
        } catch (err) {
            setError("Failed to save address. Please try again.");
        }
    };

    const deleteAddress = async (addressId: string) => {
        if (!window.confirm("Are you sure you want to delete this address?")) return;

        try {
            const newAddresses = addresses.filter((a) => a.id !== addressId);

            // If we deleted the default, make the first one default
            if (newAddresses.length > 0 && !newAddresses.some((a) => a.isDefault)) {
                newAddresses[0].isDefault = true;
            }

            await saveAddresses(newAddresses);
            setSuccess("Address deleted!");
            setTimeout(() => setSuccess(null), 3000);
        } catch (err) {
            setError("Failed to delete address.");
        }
    };

    const setAsDefault = async (addressId: string) => {
        try {
            const newAddresses = addresses.map((a) => ({
                ...a,
                isDefault: a.id === addressId,
            }));
            await saveAddresses(newAddresses);
            setSuccess("Default address updated!");
            setTimeout(() => setSuccess(null), 3000);
        } catch (err) {
            setError("Failed to update default address.");
        }
    };

    if (loading) {
        return (
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-8 shadow-sm">
                <div className="flex items-center justify-center py-12">
                    <Loader className="w-8 h-8 text-brand-primary animate-spin" />
                </div>
            </div>
        );
    }

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-6 shadow-sm">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-12 h-12 bg-blue-100 dark:bg-blue-900/20 rounded-xl flex items-center justify-center">
                            <MapPin className="w-6 h-6 text-blue-500" />
                        </div>
                        <div>
                            <h1 className="text-2xl font-bold text-brand-text dark:text-dark-text">Addresses</h1>
                            <p className="text-brand-textLight dark:text-dark-textLight">
                                Manage your delivery addresses
                            </p>
                        </div>
                    </div>
                    <button
                        onClick={openAddModal}
                        className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg
                                 hover:bg-opacity-90 transition-all"
                    >
                        <Plus className="w-4 h-4" />
                        Add Address
                    </button>
                </div>
            </div>

            {/* Messages */}
            {success && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 p-4 bg-green-50 dark:bg-green-900/20 rounded-xl text-green-600 dark:text-green-400"
                >
                    <CheckCircle className="w-5 h-5" />
                    {success}
                </motion.div>
            )}

            {error && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-2 p-4 bg-red-50 dark:bg-red-900/20 rounded-xl text-red-600 dark:text-red-400"
                >
                    <AlertCircle className="w-5 h-5" />
                    {error}
                </motion.div>
            )}

            {/* Addresses List */}
            {addresses.length === 0 ? (
                <div className="bg-white dark:bg-dark-bgSecondary rounded-xl p-12 shadow-sm text-center">
                    <MapPin className="w-16 h-16 text-gray-300 dark:text-gray-600 mx-auto mb-4" />
                    <h2 className="text-xl font-semibold text-brand-text dark:text-dark-text mb-2">
                        No addresses yet
                    </h2>
                    <p className="text-brand-textLight dark:text-dark-textLight mb-6">
                        Add your first delivery address to get started.
                    </p>
                    <button
                        onClick={openAddModal}
                        className="inline-flex items-center gap-2 px-6 py-3 bg-brand-primary text-white rounded-xl
                                 hover:bg-opacity-90 transition-all"
                    >
                        <Plus className="w-5 h-5" />
                        Add Address
                    </button>
                </div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {addresses.map((address, index) => (
                        <motion.div
                            key={address.id}
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: index * 0.05 }}
                            className={`bg-white dark:bg-dark-bgSecondary rounded-xl p-5 shadow-sm border-2 ${
                                address.isDefault
                                    ? "border-brand-primary"
                                    : "border-transparent"
                            }`}
                        >
                            {/* Header */}
                            <div className="flex items-center justify-between mb-3">
                                <div className="flex items-center gap-2">
                                    {address.type === "home" ? (
                                        <Home className="w-5 h-5 text-brand-primary" />
                                    ) : address.type === "work" ? (
                                        <Building className="w-5 h-5 text-brand-primary" />
                                    ) : (
                                        <MapPin className="w-5 h-5 text-brand-primary" />
                                    )}
                                    <span className="font-semibold text-brand-text dark:text-dark-text">
                                        {address.label || address.type.charAt(0).toUpperCase() + address.type.slice(1)}
                                    </span>
                                    {address.isDefault && (
                                        <span className="text-xs bg-brand-primary/10 text-brand-primary px-2 py-0.5 rounded-full">
                                            Default
                                        </span>
                                    )}
                                </div>
                                <div className="flex items-center gap-1">
                                    {!address.isDefault && (
                                        <button
                                            onClick={() => setAsDefault(address.id)}
                                            className="p-2.5 text-gray-400 hover:text-brand-primary transition-colors"
                                            title="Set as default"
                                        >
                                            <Star className="w-5 h-5" />
                                        </button>
                                    )}
                                    <button
                                        onClick={() => openEditModal(address)}
                                        className="p-2.5 text-gray-400 hover:text-brand-primary transition-colors"
                                    >
                                        <Edit2 className="w-5 h-5" />
                                    </button>
                                    <button
                                        onClick={() => deleteAddress(address.id)}
                                        className="p-2.5 text-gray-400 hover:text-red-500 transition-colors"
                                    >
                                        <Trash2 className="w-5 h-5" />
                                    </button>
                                </div>
                            </div>

                            {/* Address Details */}
                            <div className="text-sm text-brand-textLight dark:text-dark-textLight space-y-1">
                                <p className="font-medium text-brand-text dark:text-dark-text">{address.fullName}</p>
                                <p>{address.addressLine1}</p>
                                {address.addressLine2 && <p>{address.addressLine2}</p>}
                                <p>
                                    {address.city}, {address.state} {address.zipCode}
                                </p>
                                <p>{address.country}</p>
                                <p className="pt-1">{address.phone}</p>
                            </div>
                        </motion.div>
                    ))}
                </div>
            )}

            {/* Add/Edit Modal */}
            <AnimatePresence>
                {showModal && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
                        onClick={() => setShowModal(false)}
                    >
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className="bg-white dark:bg-dark-bgSecondary rounded-2xl w-full max-w-lg max-h-[90vh] overflow-y-auto"
                            onClick={(e) => e.stopPropagation()}
                        >
                            <div className="p-6 border-b border-gray-100 dark:border-dark-border flex items-center justify-between">
                                <h2 className="text-xl font-bold text-brand-text dark:text-dark-text">
                                    {editingAddress ? "Edit Address" : "Add New Address"}
                                </h2>
                                <button
                                    onClick={() => setShowModal(false)}
                                    className="p-2 hover:bg-gray-100 dark:hover:bg-dark-bg rounded-lg"
                                >
                                    <X className="w-5 h-5" />
                                </button>
                            </div>

                            <form onSubmit={handleSubmit} className="p-6 space-y-4">
                                {/* Type Selection */}
                                <div>
                                    <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                        Address Type
                                    </label>
                                    <div className="flex gap-2 sm:gap-3">
                                        {(["home", "work", "other"] as const).map((type) => (
                                            <button
                                                key={type}
                                                type="button"
                                                onClick={() => setFormData({ ...formData, type })}
                                                className={`flex-1 min-w-0 flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-4 py-2 rounded-lg border-2 transition-all text-sm sm:text-base ${
                                                    formData.type === type
                                                        ? "border-brand-primary bg-brand-primary/10"
                                                        : "border-gray-200 dark:border-dark-border"
                                                }`}
                                            >
                                                {type === "home" && <Home className="w-4 h-4" />}
                                                {type === "work" && <Building className="w-4 h-4" />}
                                                {type === "other" && <MapPin className="w-4 h-4" />}
                                                {type.charAt(0).toUpperCase() + type.slice(1)}
                                            </button>
                                        ))}
                                    </div>
                                </div>

                                {/* Label */}
                                <div>
                                    <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                        Label (optional)
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.label}
                                        onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                                        placeholder="e.g., Mom's House"
                                        className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                 bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                    />
                                </div>

                                {/* Full Name */}
                                <div>
                                    <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                        Full Name *
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.fullName}
                                        onChange={(e) => setFormData({ ...formData, fullName: e.target.value })}
                                        required
                                        className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                 bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                    />
                                </div>

                                {/* Phone */}
                                <PhoneInput
                                    value={formData.phone}
                                    onChange={(phone) => setFormData({ ...formData, phone })}
                                    required
                                    label="Phone Number"
                                />

                                {/* Address Line 1 */}
                                <div>
                                    <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                        Address Line 1 *
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.addressLine1}
                                        onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })}
                                        placeholder="Street address"
                                        required
                                        className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                 bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                    />
                                </div>

                                {/* Address Line 2 */}
                                <div>
                                    <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                        Address Line 2
                                    </label>
                                    <input
                                        type="text"
                                        value={formData.addressLine2}
                                        onChange={(e) => setFormData({ ...formData, addressLine2: e.target.value })}
                                        placeholder="Apt, Suite, Unit, etc."
                                        className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                 bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                 focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                    />
                                </div>

                                {/* City, State, ZIP */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                            City *
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.city}
                                            onChange={(e) => setFormData({ ...formData, city: e.target.value })}
                                            required
                                            className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                     bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                            State *
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.state}
                                            onChange={(e) => setFormData({ ...formData, state: e.target.value })}
                                            required
                                            className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                     bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                        />
                                    </div>
                                </div>

                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                            ZIP Code *
                                        </label>
                                        <input
                                            type="text"
                                            value={formData.zipCode}
                                            onChange={(e) => setFormData({ ...formData, zipCode: e.target.value })}
                                            required
                                            className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                     bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                        />
                                    </div>
                                    <div>
                                        <label className="block text-sm font-medium text-brand-text dark:text-dark-text mb-2">
                                            Country *
                                        </label>
                                        <select
                                            value={formData.country}
                                            onChange={(e) => setFormData({ ...formData, country: e.target.value })}
                                            className="w-full px-4 py-2 rounded-lg border border-gray-200 dark:border-dark-border
                                                     bg-white dark:bg-dark-bg text-brand-text dark:text-dark-text
                                                     focus:outline-none focus:ring-2 focus:ring-brand-primary"
                                        >
                                            <option value="United States">United States</option>
                                            <option value="Canada">Canada</option>
                                            <option value="India">India</option>
                                            <option value="United Kingdom">United Kingdom</option>
                                        </select>
                                    </div>
                                </div>

                                {/* Default Checkbox */}
                                <label className="flex items-center gap-3 cursor-pointer">
                                    <input
                                        type="checkbox"
                                        checked={formData.isDefault}
                                        onChange={(e) => setFormData({ ...formData, isDefault: e.target.checked })}
                                        className="w-5 h-5 rounded border-gray-300 text-brand-primary focus:ring-brand-primary"
                                    />
                                    <span className="text-brand-text dark:text-dark-text">
                                        Set as default address
                                    </span>
                                </label>

                                {/* Submit Button */}
                                <div className="flex gap-3 pt-4">
                                    <button
                                        type="button"
                                        onClick={() => setShowModal(false)}
                                        className="flex-1 px-4 py-2 border border-gray-200 dark:border-dark-border
                                                 text-brand-text dark:text-dark-text rounded-lg hover:bg-gray-50 dark:hover:bg-dark-bg"
                                    >
                                        Cancel
                                    </button>
                                    <button
                                        type="submit"
                                        disabled={saving}
                                        className="flex-1 flex items-center justify-center gap-2 px-4 py-2 bg-brand-primary text-white
                                                 rounded-lg hover:bg-opacity-90 disabled:opacity-50"
                                    >
                                        {saving ? (
                                            <>
                                                <Loader className="w-4 h-4 animate-spin" />
                                                Saving...
                                            </>
                                        ) : (
                                            <>
                                                <CheckCircle className="w-4 h-4" />
                                                {editingAddress ? "Update" : "Add"} Address
                                            </>
                                        )}
                                    </button>
                                </div>
                            </form>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
}
