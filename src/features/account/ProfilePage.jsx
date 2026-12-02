import { useEffect, useState } from "react";
import { Calendar, FileText, LogOut, Mail } from "lucide-react";
import { logout, useAuthStore } from "@/features/auth/authStore";
import Button from "@/ui/Button";
import Modal from "@/ui/ConfirmDialog";
import { getUserPostsCount } from "@/lib/db";
import Avatar from "@/ui/Avatar";

export default function Profile() {
    const user = useAuthStore((state) => state.user);
    const [publishedPostsCount, setPublishedPostsCount] = useState(0);
    const [loadingCount, setLoadingCount] = useState(true);
    const [showLogoutModal, setShowLogoutModal] = useState(false);

    // RequireAuth garantiza que hay usuario
    useEffect(() => {
        getUserPostsCount(user.id, "published")
            .then(setPublishedPostsCount)
            .catch((error) => console.error("Could not load post count:", error))
            .finally(() => setLoadingCount(false));
    }, [user.id]);


    const { user_metadata, app_metadata } = user;
    const joinDate = new Date(user.created_at).toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
    });

    return (
        <div className="flex-1 p-8">
            <title>Profile | Utools</title>
            <h1 className="font-primary text-5xl mb-8">Profile</h1>

            <div className="max-w-2xl">
                {/* Profile Card */}
                <div className="bg-dark border border-white/10 rounded-2xl p-8 mb-6 relative overflow-hidden group hover:border-white/30 transition-all duration-300">
                    <div className="absolute -inset-[1px] bg-gradient-to-r from-light-blue via-purple to-pink rounded-2xl blur-sm opacity-0 group-hover:opacity-20 -z-10 transition-opacity duration-300"></div>
                    
                    <div className="flex items-start gap-6 mb-6">
                        <div className="relative">
                            <Avatar user={user} size={96} className="w-24 h-24 border-2 border-white/20" />
                            <div className="absolute -inset-1 bg-gradient-to-r from-light-blue via-purple to-pink rounded-full blur opacity-50 -z-10"></div>
                        </div>
                        
                        <div className="flex-1">
                            <h2 className="text-3xl font-bold text-white mb-2">
                                {user_metadata.name || user_metadata.full_name || "User"}
                            </h2>
                            <div className="flex items-center gap-2 text-white/70 mb-3">
                                <Mail size={14} />
                                <p className="text-sm">{user.email}</p>
                            </div>
                            <div className="flex items-center gap-2 text-white/70">
                                <Calendar size={14} />
                                <p className="text-sm">Member since {joinDate}</p>
                            </div>
                        </div>
                    </div>

                    {/* Provider Info */}
                    <div className="pt-6 border-t border-white/10">
                        <p className="text-sm text-white/50 mb-2">Connected with</p>
                        <div className="flex items-center gap-2">
                            {
                                app_metadata.providers.map((provider) => (
                                    <span 
                                        key={provider}
                                        className="px-3 py-1 bg-white/10 rounded-full text-sm text-white capitalize"
                                    >
                                        {provider}
                                    </span>
                                ))
                            }
                        </div>
                    </div>
                </div>

                {/* Account Stats */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                    <div className="bg-dark border border-white/10 rounded-xl p-6 hover:border-white/30 transition-colors">
                        <h3 className="text-white/60 text-sm mb-2">Published Posts</h3>
                        <div className="flex items-center gap-2">
                            <FileText size={20} className="text-light-blue" />
                            <p className="text-white text-2xl font-bold">
                                {loadingCount ? "..." : publishedPostsCount}
                            </p>
                        </div>
                    </div>
                    
                    <div className="bg-dark border border-white/10 rounded-xl p-6 hover:border-white/30 transition-colors">
                        <h3 className="text-white/60 text-sm mb-2">Account ID</h3>
                        <p className="text-white font-mono text-xs break-all">{user.id}</p>
                    </div>
                    
                    <div className="bg-dark border border-white/10 rounded-xl p-6 hover:border-white/30 transition-colors">
                        <h3 className="text-white/60 text-sm mb-2">Last Sign In</h3>
                        <p className="text-white text-sm">
                            {new Date(user.last_sign_in_at).toLocaleDateString('en-US', {
                                year: 'numeric',
                                month: 'short',
                                day: 'numeric',
                                hour: '2-digit',
                                minute: '2-digit'
                            })}
                        </p>
                    </div>
                </div>

                {/* Actions */}
                <div className="bg-dark border border-white/10 rounded-xl p-6">
                    <h3 className="text-xl font-bold text-white mb-4">Account Actions</h3>
                    <Button 
                        onClick={() => setShowLogoutModal(true)}
                        variant="danger"
                    >
                        <LogOut size={16} />
                        <span>Sign Out</span>
                    </Button>
                </div>
            </div>

            <Modal
                isOpen={showLogoutModal}
                onClose={() => setShowLogoutModal(false)}
                onConfirm={logout}
                title="Sign Out"
                message="Are you sure you want to sign out of your account?"
                confirmText="Sign Out"
                cancelText="Cancel"
                danger={true}
            />
        </div>
    );
}
