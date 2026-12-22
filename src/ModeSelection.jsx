// src/ModeSelection.jsx
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthState, useAuthActions } from './AuthContext';
import { supabase } from './lib/supabase';
import './App.css';

const ModeSelection = () => {
    const navigate = useNavigate();
    const { user, loading } = useAuthState();  
    const { setMode, clearAuthState } = useAuthActions();
    const [saving, setSaving] = useState(false);

    // ✅ Safe navigation
    const safeNavigate = (path) => {
        try {
            navigate(path);
        } catch (err) {
            console.warn('[ModeSelection] Navigation failed:', err);
            window.location.href = path;
        }
    };

    useEffect(() => {
        if (loading) return;
        if (user) return;
        const timer = setTimeout(() => {
            safeNavigate('/login?fresh=true');
        }, 3000);
        return () => clearTimeout(timer);
    }, [user, loading, safeNavigate]);

    // ✅ Handle mode selection
    const handleModeSelect = async (mode) => {
        if (!user?.id) return; 
        setSaving(true);
        
        try {
            // 1. Save the capability to the database FIRST
            const updateData = mode === 'buyer' 
                ? { is_buyer: true } 
                : { is_seller: true };

            // Use upsert so if the signup insert failed, this fixes it
            const { error } = await supabase
                .from('profiles')
                .upsert(
                    { user_id: user.id, ...updateData },
                    { onConflict: 'user_id' }
                );

            if (error) throw error; // Stop if DB fails
            
            // 2. Save to localStorage / AuthContext ONLY after DB succeeds
            setMode(mode); 
            
            // 3. Send them to the setup form
            if (mode === 'buyer') {
                safeNavigate('/buyer-decision');
            } else {
                safeNavigate('/seller-decision');
            }
            
        } catch (err) {
            console.error("DB Error saving mode:", err);
            alert(
                "DB Error:\n" +
                "Message: " + (err?.message || 'no message') + "\n" +
                "Code: " + (err?.code || 'no code') + "\n" +
                "Details: " + (err?.details || 'no details') + "\n" +
                "Hint: " + (err?.hint || 'no hint')
            );

        } finally {
            setSaving(false);
        }
    };    
    
    // ✅ Handle back to login
    const handleBack = async () => {
        try {
            clearAuthState();
            await supabase.auth.signOut();
            localStorage.removeItem('straun_selectedMode');
            localStorage.removeItem('straun_selectedMode_timestamp');
            localStorage.removeItem('straun_selectedMode_user');
            localStorage.removeItem('straun_profileComplete');
        } catch (e) {
            console.warn('[ModeSelection] Sign out error:', e);
        }
        safeNavigate('/login');
    };

    return (
        <div className="mode-selection-page" style={{ minHeight: '100vh', background: '#eeeeee' }}>
            <div className="mode-selection-screen">
                <div className="mode-selection-header">
                    <h1 className="mode-selection-title">
                        Welcome to Straun Marketing AI Engine
                    </h1>
                    <p className="mode-selection-subtitle" style={{ color: '#0f172a' }}>
                        {user?.email 
                            ? `Signed in as ${user.email}` 
                            : 'Choose how you want to use the platform:'}
                    </p>
                    <p className="mode-selection-required">
                        <strong>Important:</strong> You must complete the setup form for your chosen mode before proceeding.
                    </p>
                </div>
                
                <div className="mode-selection-cards">
                    <div className="mode-card seller-mode-card">
                        <div className="mode-card-icon">🛒</div>
                        <h2 className="mode-card-title">I'm a Seller</h2>
                        <p className="mode-card-description">
                            List your products and find customers who are interested in what you're selling.
                        </p>
                        <button 
                            onClick={() => handleModeSelect('seller')}
                            className="mode-card-button"
                            disabled={saving}
                        >
                            {saving ? 'Saving...' : 'Choose Seller Mode'}
                        </button>
                        <div className="mode-requirements">
                            <p><strong>Required for Seller Setup:</strong></p>
                            <ul className="mode-features">
                                <li>Your location</li>
                                <li>Phone number</li>
                                <li>At least one product to sell</li>
                            </ul>
                        </div>
                    </div>
                    
                    <div className="mode-card buyer-mode-card">
                        <div className="mode-card-icon">🔍</div>
                        <h2 className="mode-card-title">I'm a Buyer</h2>
                        <p className="mode-card-description">
                            Find products you're looking for and connect with sellers in your area.
                        </p>
                        <button 
                            onClick={() => handleModeSelect('buyer')}
                            className="mode-card-button"
                            disabled={saving}
                        >
                            {saving ? 'Saving...' : 'Choose Buyer Mode'}
                        </button>
                        <div className="mode-requirements">
                            <p><strong>Required for Buyer Setup:</strong></p>
                            <ul className="mode-features">
                                <li>Your location</li>
                                <li>Phone number</li>
                                <li>Product interests</li>
                            </ul>
                        </div>
                    </div>
                </div>
                
                <div className="mode-selection-footer">
                    <p className="mode-note">
                        <strong>Note:</strong> You will be required to complete a setup form for your chosen mode.
                    </p>
                    <button
                        onClick={handleBack}
                        style={{
                            marginTop: '20px',
                            background: 'none',
                            border: 'none',
                            color: '#666',
                            cursor: 'pointer',
                            fontSize: '14px',
                            textDecoration: 'underline'
                        }}
                    >
                        ← Back to Login
                    </button>
                </div>
            </div>
        </div>
    );
};

export default ModeSelection;