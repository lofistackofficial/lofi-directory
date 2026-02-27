import React, { useState } from 'react';
import { Bell, X, Check, AlertTriangle, Info, CheckCircle, XCircle } from 'lucide-react';
import { Notification } from '../types';

interface NotificationPanelProps {
  notifications: Notification[];
  onMarkRead: (id: string, actionTarget?: string) => void;
  onClose: () => void;
}

export function NotificationPanel({ notifications, onMarkRead, onClose }: NotificationPanelProps) {
  const [activeTab, setActiveTab] = useState<'unread' | 'all'>('unread');

  const unread = notifications.filter(n => !n.isRead);
  const displayed = activeTab === 'unread' ? unread : notifications;

  function getIcon(type: Notification['type']) {
    switch (type) {
      case 'SUCCESS': return <CheckCircle size={16} className="text-green-500" />;
      case 'WARNING': return <AlertTriangle size={16} className="text-amber-500" />;
      case 'ERROR': return <XCircle size={16} className="text-red-500" />;
      case 'ACTION_REQUIRED': return <AlertTriangle size={16} className="text-orange-500" />;
      default: return <Info size={16} className="text-blue-500" />;
    }
  }

  function getBg(type: Notification['type']) {
    switch (type) {
      case 'SUCCESS': return 'bg-green-50 border-green-100';
      case 'WARNING': return 'bg-amber-50 border-amber-100';
      case 'ERROR': return 'bg-red-50 border-red-100';
      case 'ACTION_REQUIRED': return 'bg-orange-50 border-orange-100';
      default: return 'bg-blue-50 border-blue-100';
    }
  }

  return (
    <div className="fixed inset-y-0 right-0 w-full sm:w-96 bg-white shadow-2xl z-50 flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-slate-200">
        <div className="flex items-center gap-2">
          <Bell size={20} className="text-slate-700" />
          <h2 className="font-semibold text-slate-800">Notifications</h2>
          {unread.length > 0 && (
            <span className="bg-red-500 text-white text-xs rounded-full px-2 py-0.5">{unread.length}</span>
          )}
        </div>
        <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
          <X size={20} />
        </button>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveTab('unread')}
          className={`flex-1 py-2 text-sm font-medium ${activeTab === 'unread' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-500'}`}
        >
          Unread ({unread.length})
        </button>
        <button
          onClick={() => setActiveTab('all')}
          className={`flex-1 py-2 text-sm font-medium ${activeTab === 'all' ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-500'}`}
        >
          All ({notifications.length})
        </button>
      </div>

      {/* List */}
      <div className="flex-1 overflow-y-auto">
        {displayed.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-64 text-slate-400">
            <Bell size={32} className="mb-2 text-slate-300" />
            <p className="text-sm">No {activeTab === 'unread' ? 'unread ' : ''}notifications</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {displayed.map(notif => (
              <div
                key={notif.id}
                className={`p-4 ${!notif.isRead ? 'bg-blue-50/30' : ''}`}
              >
                <div className={`rounded-lg p-3 border ${getBg(notif.type)}`}>
                  <div className="flex items-start gap-3">
                    <div className="flex-shrink-0 mt-0.5">{getIcon(notif.type)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="font-medium text-sm text-slate-800">{notif.title}</div>
                      <div className="text-xs text-slate-600 mt-1">{notif.message}</div>
                      {notif.senderName && (
                        <div className="text-xs text-slate-400 mt-1">From: {notif.senderName}</div>
                      )}
                      <div className="text-xs text-slate-400 mt-1">
                        {new Date(notif.createdAt).toLocaleString()}
                      </div>
                    </div>
                    {!notif.isRead && (
                      <button
                        onClick={() => onMarkRead(notif.id, notif.actionTarget)}
                        className="flex-shrink-0 text-slate-400 hover:text-green-600"
                        title="Mark as read"
                      >
                        <Check size={16} />
                      </button>
                    )}
                  </div>
                  {notif.requiresAction && notif.actionLabel && !notif.isRead && (
                    <button
                      onClick={() => onMarkRead(notif.id, notif.actionTarget)}
                      className="mt-2 w-full py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg hover:bg-blue-700"
                    >
                      {notif.actionLabel}
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
