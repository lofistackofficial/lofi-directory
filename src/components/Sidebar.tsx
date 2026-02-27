import React, { useState } from 'react';
import {
  LayoutDashboard, Users, Clock, CalendarDays, FileText,
  Settings, LogOut, Bell, DollarSign, ExternalLink, Menu, X,
  Megaphone, ShieldCheck
} from 'lucide-react';
import { Employee } from '../types';
import { FINANCE_ACCESS_EMAILS, SYSTEM_ACCOUNTS } from '../constants';

interface SidebarProps {
  currentUser: Employee;
  activeView: string;
  onViewChange: (view: string) => void;
  onLogout: () => void;
  notificationCount: number;
  isConnected: boolean;
  isMobileOpen?: boolean;
  onMobileClose?: () => void;
}

export function Sidebar({
  currentUser,
  activeView,
  onViewChange,
  onLogout,
  notificationCount,
  isConnected,
  isMobileOpen,
  onMobileClose,
}: SidebarProps) {
  const isAdmin = currentUser.role === 'ADMIN';
  const isHR = currentUser.role === 'HR';
  const isPM = currentUser.role === 'PM';
  const isTeamLead = currentUser.role === 'TEAM_LEAD';
  const canSeeFinance = FINANCE_ACCESS_EMAILS.includes(currentUser.email) ||
    currentUser.membershipRoles?.some(r => r.toLowerCase().includes('finance'));
  const canSeeReports = isAdmin || isHR || isPM || isTeamLead;
  const isSystemAccount = SYSTEM_ACCOUNTS.includes(currentUser.email);

  const navItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, show: true },
    { id: 'attendance', label: 'My Attendance', icon: Clock, show: true },
    { id: 'leave', label: 'Leave', icon: CalendarDays, show: true },
    { id: 'directory', label: 'Employee Directory', icon: Users, show: isAdmin || isHR || isPM || isTeamLead },
    { id: 'approvals', label: 'Approvals', icon: ShieldCheck, show: isAdmin || isHR },
    { id: 'reports', label: 'Reports', icon: FileText, show: canSeeReports },
    { id: 'finance', label: 'Finance', icon: DollarSign, show: canSeeFinance },
    { id: 'announcements', label: 'Announcements', icon: Megaphone, show: isAdmin || isHR || isPM },
    { id: 'profile', label: 'My Profile', icon: Users, show: !isSystemAccount },
    { id: 'settings', label: 'Policy Settings', icon: Settings, show: isAdmin || isHR },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-slate-900 text-white">
      {/* Logo */}
      <div className="p-4 border-b border-slate-700">
        <div className="flex items-center justify-between">
          <img
            src="https://storage.googleapis.com/msgsndr/5EOza2NVupRx5Q09FXtM/media/697032f0fc6c32190ae84c9f.png"
            alt="LofiStack"
            className="h-10 object-contain"
            onError={e => {
              (e.target as HTMLImageElement).style.display = 'none';
              const sibling = (e.target as HTMLImageElement).nextElementSibling;
              if (sibling) (sibling as HTMLElement).style.display = 'block';
            }}
          />
          <span className="text-slate-300 font-bold text-lg hidden">LofiStack OS</span>
          {isMobileOpen && (
            <button onClick={onMobileClose} className="text-slate-400 hover:text-white lg:hidden">
              <X size={20} />
            </button>
          )}
        </div>
        {/* Connection status */}
        <div className="flex items-center gap-2 mt-2">
          <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-400' : 'bg-red-400'}`} />
          <span className="text-xs text-slate-400">{isConnected ? 'Live' : 'Offline'}</span>
        </div>
      </div>

      {/* User info */}
      <div className="p-4 border-b border-slate-700">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center text-sm font-bold flex-shrink-0">
            {currentUser.name.charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <div className="font-medium text-sm text-white truncate">{currentUser.name}</div>
            <div className="text-xs text-slate-400 truncate">{currentUser.role}</div>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto p-3 space-y-1">
        {navItems.filter(item => item.show).map(item => (
          <button
            key={item.id}
            onClick={() => {
              onViewChange(item.id);
              onMobileClose?.();
            }}
            className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
              activeView === item.id
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
            }`}
          >
            <item.icon size={18} />
            {item.label}
          </button>
        ))}

        {/* External links */}
        <div className="pt-2 border-t border-slate-700 mt-2">
          <a
            href="https://membership.lofistack.com"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <ExternalLink size={18} /> Courses
          </a>
          <a
            href="https://lofistack.proofhub.com"
            target="_blank"
            rel="noopener noreferrer"
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition-colors"
          >
            <ExternalLink size={18} /> ProofHub
          </a>
        </div>
      </nav>

      {/* Notifications & Logout */}
      <div className="p-3 border-t border-slate-700 space-y-1">
        <button
          onClick={() => { onViewChange('notifications'); onMobileClose?.(); }}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
            activeView === 'notifications'
              ? 'bg-blue-600 text-white'
              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
          }`}
        >
          <div className="relative">
            <Bell size={18} />
            {notificationCount > 0 && (
              <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center text-[10px]">
                {notificationCount > 9 ? '9+' : notificationCount}
              </span>
            )}
          </div>
          Notifications {notificationCount > 0 && `(${notificationCount})`}
        </button>

        <button
          onClick={onLogout}
          className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium text-red-400 hover:bg-red-900/20 hover:text-red-300 transition-colors"
        >
          <LogOut size={18} /> Logout
        </button>
      </div>

      <div className="px-4 py-2 text-xs text-slate-600 text-center">
        © 2026 LofiStack. All Rights Reserved.
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop sidebar */}
      <div className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 lg:z-30">
        {sidebarContent}
      </div>

      {/* Mobile sidebar overlay */}
      {isMobileOpen && (
        <div className="lg:hidden fixed inset-0 z-40 flex">
          <div className="fixed inset-0 bg-black/50" onClick={onMobileClose} />
          <div className="relative flex flex-col w-64 bg-slate-900">
            {sidebarContent}
          </div>
        </div>
      )}
    </>
  );
}
