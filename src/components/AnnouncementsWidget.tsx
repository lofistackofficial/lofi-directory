import React, { useState } from 'react';
import { Megaphone, Plus, Edit2, Trash2, Pin, X } from 'lucide-react';
import { Announcement, Employee } from '../types';

interface AnnouncementsWidgetProps {
  announcements: Announcement[];
  currentUser: Employee;
  onAdd: (ann: Partial<Announcement>) => void;
  onEdit: (id: string, updates: Partial<Announcement>) => void;
  onDelete: (id: string) => void;
}

export function AnnouncementsWidget({ announcements, currentUser, onAdd, onEdit, onDelete }: AnnouncementsWidgetProps) {
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', content: '', expirationDate: '', isPinned: false });

  const canManage = ['ADMIN', 'HR', 'PM'].includes(currentUser.role);
  const today = new Date().toISOString().split('T')[0];

  // Filter expired announcements
  const active = announcements.filter(a => {
    if (a.expirationDate && a.expirationDate < today) return false;
    return true;
  }).sort((a, b) => {
    if (a.isPinned && !b.isPinned) return -1;
    if (!a.isPinned && b.isPinned) return 1;
    return new Date(b.postedAt).getTime() - new Date(a.postedAt).getTime();
  });

  function startEdit(ann: Announcement) {
    setEditingId(ann.id);
    setForm({
      title: ann.title,
      content: ann.content,
      expirationDate: ann.expirationDate || '',
      isPinned: ann.isPinned || false,
    });
    setShowForm(true);
  }

  function handleSubmit() {
    if (!form.title.trim() || !form.content.trim()) return;
    if (editingId) {
      onEdit(editingId, form);
    } else {
      onAdd({
        ...form,
        postedBy: currentUser.name,
        postedAt: new Date().toISOString(),
      });
    }
    setShowForm(false);
    setEditingId(null);
    setForm({ title: '', content: '', expirationDate: '', isPinned: false });
  }

  return (
    <div className="bg-white rounded-xl border border-slate-200">
      <div className="flex items-center justify-between p-4 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <Megaphone size={18} className="text-slate-600" />
          <h3 className="font-semibold text-slate-800">Announcements</h3>
        </div>
        {canManage && (
          <button
            onClick={() => { setShowForm(true); setEditingId(null); setForm({ title: '', content: '', expirationDate: '', isPinned: false }); }}
            className="flex items-center gap-1 text-xs bg-blue-50 text-blue-600 px-3 py-1.5 rounded-lg hover:bg-blue-100"
          >
            <Plus size={14} /> New
          </button>
        )}
      </div>

      {showForm && canManage && (
        <div className="p-4 bg-slate-50 border-b border-slate-100">
          <div className="space-y-3">
            <input
              type="text"
              value={form.title}
              onChange={e => setForm(f => ({ ...f, title: e.target.value }))}
              placeholder="Announcement title..."
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <textarea
              value={form.content}
              onChange={e => setForm(f => ({ ...f, content: e.target.value }))}
              placeholder="Announcement content..."
              rows={3}
              className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm text-slate-900 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="block text-xs text-slate-500 mb-1">Expiration Date</label>
                <input
                  type="date"
                  value={form.expirationDate}
                  onChange={e => setForm(f => ({ ...f, expirationDate: e.target.value }))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-1.5 text-sm text-slate-900 bg-white"
                />
              </div>
              <div className="flex items-end pb-1">
                <label className="flex items-center gap-2 text-sm text-slate-600 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.isPinned}
                    onChange={e => setForm(f => ({ ...f, isPinned: e.target.checked }))}
                    className="rounded"
                  />
                  Pin
                </label>
              </div>
            </div>
            <div className="flex gap-2 justify-end">
              <button onClick={() => { setShowForm(false); setEditingId(null); }} className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-100">Cancel</button>
              <button onClick={handleSubmit} className="px-3 py-1.5 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700">{editingId ? 'Update' : 'Post'}</button>
            </div>
          </div>
        </div>
      )}

      <div className="divide-y divide-slate-50 max-h-96 overflow-y-auto">
        {active.length === 0 ? (
          <div className="p-6 text-center text-slate-400 text-sm">No announcements</div>
        ) : (
          active.map(ann => (
            <div key={ann.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="flex-1">
                  <div className="flex items-center gap-2 mb-1">
                    {ann.isPinned && <Pin size={12} className="text-blue-500" />}
                    <span className="font-medium text-slate-800 text-sm">{ann.title}</span>
                  </div>
                  <p className="text-sm text-slate-600">{ann.content}</p>
                  <div className="text-xs text-slate-400 mt-2">
                    {ann.postedBy} · {new Date(ann.postedAt).toLocaleDateString()}
                    {ann.expirationDate && ` · Expires ${ann.expirationDate}`}
                  </div>
                </div>
                {canManage && (
                  <div className="flex gap-1 flex-shrink-0">
                    {(!ann.expirationDate || ann.expirationDate >= today) && (
                      <button onClick={() => startEdit(ann)} className="text-slate-400 hover:text-blue-500 p-1">
                        <Edit2 size={14} />
                      </button>
                    )}
                    <button onClick={() => onDelete(ann.id)} className="text-slate-400 hover:text-red-500 p-1">
                      <Trash2 size={14} />
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
