import React, { useState, useRef } from 'react';
import { motion } from 'framer-motion';
import { User, Phone, Mail, Camera, Check, AlertCircle, Loader } from 'lucide-react';
import { useAuth } from '../../contexts/AuthContext';
import { decryptName, decryptEmail, decryptPhone } from '../../services/encryption';
import { uploadImage } from '../../services/firebaseStorage';
import { updateProfile } from 'firebase/auth';

const ProfilePage: React.FC = () => {
    const { user, userProfile, updateUserProfile } = useAuth();
    const [isEditing, setIsEditing] = useState(false);
    const [saving, setSaving] = useState(false);
    const [success, setSuccess] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [uploadingImage, setUploadingImage] = useState(false);
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [formData, setFormData] = useState({
        name: decryptName(userProfile?.name) || user?.displayName || '',
        email: decryptEmail(userProfile?.email) || user?.email || '',
        phone: decryptPhone(userProfile?.phone) || user?.phoneNumber || '',
    });

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file || !user) return;

        setUploadingImage(true);
        setError(null);

        try {
            const photoURL = await uploadImage(file, `profile_images/${user.uid}`);
            await updateProfile(user, { photoURL });
            setSuccess(true);
            setTimeout(() => setSuccess(false), 3000);
        } catch (err: any) {
            setError(err.message || 'Failed to upload profile image');
        } finally {
            setUploadingImage(false);
            if (fileInputRef.current) {
                fileInputRef.current.value = '';
            }
        }
    };

    const handleSave = async () => {
        setSaving(true);
        setError(null);
        setSuccess(false);

        try {
            await updateUserProfile({
                name: formData.name,
                email: formData.email,
                phone: formData.phone,
            });
            setSuccess(true);
            setIsEditing(false);
            setTimeout(() => setSuccess(false), 3000);
        } catch (err: any) {
            setError(err.message || 'Failed to update profile');
        } finally {
            setSaving(false);
        }
    };

    const handleCancel = () => {
        setFormData({
            name: decryptName(userProfile?.name) || user?.displayName || '',
            email: decryptEmail(userProfile?.email) || user?.email || '',
            phone: decryptPhone(userProfile?.phone) || user?.phoneNumber || '',
        });
        setIsEditing(false);
        setError(null);
    };

    return (
        <div className="space-y-6">
            {/* Profile Header */}
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
                <div className="flex items-center gap-6">
                    <div className="relative">
                        <div className="w-20 h-20 rounded-full bg-brand-primary/10 flex items-center justify-center">
                            {uploadingImage ? (
                                <Loader className="w-8 h-8 text-brand-primary animate-spin" />
                            ) : user?.photoURL ? (
                                <img
                                    src={user.photoURL}
                                    alt="Profile"
                                    className="w-full h-full rounded-full object-cover"
                                />
                            ) : (
                                <User className="w-10 h-10 text-brand-primary" />
                            )}
                        </div>
                        <input
                            type="file"
                            ref={fileInputRef}
                            accept="image/jpeg,image/png,image/webp,image/gif"
                            onChange={handleImageUpload}
                            className="hidden"
                        />
                        <button
                            onClick={() => fileInputRef.current?.click()}
                            disabled={uploadingImage}
                            className="absolute bottom-0 right-0 w-8 h-8 bg-white dark:bg-dark-bgTertiary rounded-full shadow-lg flex items-center justify-center border border-gray-200 dark:border-dark-border hover:bg-gray-50 dark:hover:bg-dark-bg transition-colors disabled:opacity-50"
                        >
                            <Camera className="w-4 h-4 text-gray-600 dark:text-gray-400" />
                        </button>
                    </div>
                    <div>
                        <h2 className="text-2xl font-bold text-gray-900 dark:text-white">
                            {decryptName(userProfile?.name) || user?.displayName || 'User'}
                        </h2>
                        <p className="text-gray-500 dark:text-gray-400">
                            {userProfile?.role === 'admin' ? 'Administrator' :
                                userProfile?.role === 'staff' ? 'Staff Member' : 'Customer'}
                        </p>
                    </div>
                </div>
            </div>

            {/* Success Message */}
            {success && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/20 rounded-xl"
                >
                    <Check className="w-5 h-5 text-green-500" />
                    <p className="text-green-600 dark:text-green-400">Profile updated successfully!</p>
                </motion.div>
            )}

            {/* Error Message */}
            {error && (
                <motion.div
                    initial={{ opacity: 0, y: -10 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="flex items-center gap-3 p-4 bg-red-50 dark:bg-red-900/20 rounded-xl"
                >
                    <AlertCircle className="w-5 h-5 text-red-500" />
                    <p className="text-red-600 dark:text-red-400">{error}</p>
                </motion.div>
            )}

            {/* Profile Form */}
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
                <div className="flex items-center justify-between mb-6">
                    <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                        Personal Information
                    </h3>
                    {!isEditing ? (
                        <button
                            onClick={() => setIsEditing(true)}
                            className="px-4 py-2 text-brand-primary font-medium hover:bg-brand-primary/10 rounded-lg transition-colors"
                        >
                            Edit
                        </button>
                    ) : (
                        <div className="flex items-center gap-2">
                            <button
                                onClick={handleCancel}
                                className="px-4 py-2 text-gray-600 dark:text-gray-400 font-medium hover:bg-gray-100 dark:hover:bg-dark-bgTertiary rounded-lg transition-colors"
                            >
                                Cancel
                            </button>
                            <button
                                onClick={handleSave}
                                disabled={saving}
                                className="flex items-center gap-2 px-4 py-2 bg-brand-primary text-white rounded-lg font-medium hover:bg-opacity-90 disabled:opacity-50"
                            >
                                {saving ? (
                                    <>
                                        <Loader className="w-4 h-4 animate-spin" />
                                        Saving...
                                    </>
                                ) : (
                                    'Save Changes'
                                )}
                            </button>
                        </div>
                    )}
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Full Name
                        </label>
                        <div className="relative">
                            <User className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                                type="text"
                                value={formData.name}
                                onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                disabled={!isEditing}
                                className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-200 dark:border-dark-border
                                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                         disabled:bg-gray-50 dark:disabled:bg-dark-bgTertiary disabled:cursor-not-allowed
                                         focus:outline-none focus:ring-2 focus:ring-brand-primary"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Email Address
                        </label>
                        <div className="relative">
                            <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                                type="email"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                disabled={!isEditing}
                                className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-200 dark:border-dark-border
                                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                         disabled:bg-gray-50 dark:disabled:bg-dark-bgTertiary disabled:cursor-not-allowed
                                         focus:outline-none focus:ring-2 focus:ring-brand-primary"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Phone Number
                        </label>
                        <div className="relative">
                            <Phone className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                            <input
                                type="tel"
                                value={formData.phone}
                                onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                disabled={!isEditing}
                                className="w-full pl-12 pr-4 py-3 rounded-xl border border-gray-200 dark:border-dark-border
                                         bg-white dark:bg-dark-bg text-gray-900 dark:text-white
                                         disabled:bg-gray-50 dark:disabled:bg-dark-bgTertiary disabled:cursor-not-allowed
                                         focus:outline-none focus:ring-2 focus:ring-brand-primary"
                            />
                        </div>
                    </div>
                </div>
            </div>

            {/* Account Security */}
            <div className="bg-white dark:bg-dark-bgSecondary rounded-xl shadow-sm p-6">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
                    Account Security
                </h3>
                <p className="text-gray-500 dark:text-gray-400 text-sm mb-4">
                    Your account is secured with {user?.phoneNumber ? 'phone number' : user?.email ? 'email' : 'Google'} authentication.
                </p>
                <div className="flex items-center gap-3 p-4 bg-green-50 dark:bg-green-900/20 rounded-lg">
                    <Check className="w-5 h-5 text-green-500" />
                    <span className="text-green-700 dark:text-green-400">
                        Account verified
                    </span>
                </div>
            </div>
        </div>
    );
};

export default ProfilePage;
