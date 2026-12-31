/* ============================================================================
   supabase-client.js — Adapter Supabase + Auth Admin + Storage Upload
   Proyek: wiqoxtuwqtjwgkzqxcis
   Bucket: activity-images
   ============================================================================ */
(function () {
  const SUPABASE_URL = 'https://wiqoxtuwqtjwgkzqxcis.supabase.co';
  const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_ZO-aUE_sDdB1w-RE1GeyfA_BBYTo59Y';

  const STORAGE_KEY = 'xif1_supabase_session_v1';

  function loadSession() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch (_) {
      return null;
    }
  }

  function saveSession(session) {
    try {
      if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      else localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
  }

  function headers(extra = {}, useAuthToken = true) {
    const sess = loadSession();
    const token = useAuthToken && sess && sess.access_token ? sess.access_token : SUPABASE_PUBLISHABLE_KEY;
    return Object.assign(
      {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: 'Bearer ' + token,
        'Content-Type': 'application/json'
      },
      extra
    );
  }

  async function api(path, opts = {}) {
    const res = await fetch(SUPABASE_URL + path, Object.assign({}, opts, {
      headers: headers(opts.headers || {}, opts.auth !== false)
    }));
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch (_) {
      data = text;
    }
    if (!res.ok) {
      const msg = (data && (data.msg || data.message || data.error_description)) || ('HTTP ' + res.status);
      throw new Error(msg);
    }
    return data;
  }

  const auth = {
    async signInAdmin(email, password) {
      const data = await api('/auth/v1/token?grant_type=password', {
        method: 'POST',
        auth: false,
        body: JSON.stringify({ email, password })
      });
      saveSession(data);
      return data;
    },
    async signOut() {
      const sess = loadSession();
      if (sess && sess.access_token) {
        try {
          await api('/auth/v1/logout', { method: 'POST' });
        } catch (_) {}
      }
      saveSession(null);
    },
    getSession() {
      return loadSession();
    },
    async getMyProfile() {
      const sess = loadSession();
      const uid = sess && sess.user && sess.user.id;
      if (!uid) return null;
      const rows = await api('/rest/v1/profiles?id=eq.' + encodeURIComponent(uid) + '&select=id,username,display_name,role,xp');
      return Array.isArray(rows) && rows[0] ? rows[0] : null;
    }
  };

  async function uploadActivityImage(file) {
    if (!file) return '';
    const ext = (file.name.split('.').pop() || 'jpg').toLowerCase().replace(/[^a-z0-9]/g, '') || 'jpg';
    const path = 'activities/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    const sess = loadSession();
    const token = sess && sess.access_token ? sess.access_token : SUPABASE_PUBLISHABLE_KEY;

    const res = await fetch(SUPABASE_URL + '/storage/v1/object/activity-images/' + path, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: 'Bearer ' + token,
        'Content-Type': file.type || 'application/octet-stream',
        'x-upsert': 'false'
      },
      body: file
    });
    if (!res.ok) {
      const errText = await res.text();
      throw new Error('Upload gagal: ' + errText);
    }
    return SUPABASE_URL + '/storage/v1/object/public/activity-images/' + path;
  }

  window.XIF1_DB = Object.freeze({
    mode: 'supabase',
    version: '2026-12-31',
    auth,
    uploadActivityImage,
    async healthCheck() {
      await api('/rest/v1/activities?select=id&limit=1', { auth: false });
      return { ok: true, mode: this.mode };
    },
    async listActivities() {
      return api('/rest/v1/activities?select=*&order=event_date.desc.nullslast,id.desc', { auth: false });
    },
    async createActivity(payload) {
      const rows = await api('/rest/v1/activities', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload)
      });
      return rows[0];
    },
    async deleteActivity(id) {
      await api('/rest/v1/activities?id=eq.' + encodeURIComponent(id), { method: 'DELETE' });
    },
    async listBooks() {
      return api('/rest/v1/books?select=*,book_chapters(chapter_index,title)&order=id.asc', { auth: false });
    },
    async listLoans() {
      return api('/rest/v1/loans?select=*&order=created_at.desc', { auth: false });
    },
    async createLoan(payload) {
      const rows = await api('/rest/v1/loans', {
        method: 'POST',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload)
      });
      return rows[0];
    },
    async returnLoan(id) {
      const rows = await api('/rest/v1/loans?id=eq.' + encodeURIComponent(id), {
        method: 'PATCH',
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify({ status: 'Dikembalikan', returned_at: new Date().toISOString() })
      });
      return rows[0];
    },
    async listGuestbook() {
      return api('/rest/v1/guestbook_messages?select=*&order=created_at.asc', { auth: false });
    },
    async createGuestbookMessage(payload) {
      const rows = await api('/rest/v1/guestbook_messages', {
        method: 'POST',
        auth: false,
        headers: { Prefer: 'return=representation' },
        body: JSON.stringify(payload)
      });
      return rows[0];
    }
  });
})();
