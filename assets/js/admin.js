/**
 * Sakshi Mehndi Atelier - Master Owner Customization Portal
 * Gives the owner 100% full control to upload & remove artworks, list & edit shop items,
 * add & remove services, edit texts/photos, and customize every single detail of the website.
 */

const AdminPortal = {
    DEFAULT_PIN_HASH: "9f3d20c2f85970ad3a2aba841264f134892706adc62e9a70697399677e030930",
  isAuthenticated: false,
  MAX_FAILED_ATTEMPTS: 5,
  LOCKOUT_DURATION_MS: 15 * 60 * 1000, // 15-minute brute-force lockout
  lockoutTimerId: null,

  getSecurityState() {
    try {
      const raw = localStorage.getItem('mehndi_admin_sec_state');
      if (raw) {
        const parsed = JSON.parse(raw);
        return {
          failedAttempts: Number(parsed.failedAttempts) || 0,
          lockedUntil: Number(parsed.lockedUntil) || 0,
          lastAttemptTime: Number(parsed.lastAttemptTime) || 0
        };
      }
    } catch (e) {}
    return { failedAttempts: 0, lockedUntil: 0, lastAttemptTime: 0 };
  },

  saveSecurityState(state) {
    try {
      localStorage.setItem('mehndi_admin_sec_state', JSON.stringify(state));
    } catch (e) {}
  },

  checkLockoutState() {
    const state = this.getSecurityState();
    const now = Date.now();
    if (state.lockedUntil && now < state.lockedUntil) {
      this.applyLockoutUI(state.lockedUntil);
      return true;
    }
    if (state.lockedUntil && now >= state.lockedUntil) {
      this.clearLockoutUI();
      this.saveSecurityState({ failedAttempts: 0, lockedUntil: 0, lastAttemptTime: 0 });
    }
    return false;
  },

  applyLockoutUI(lockedUntil) {
    const input = document.getElementById('admin-pin-input');
    const btn = document.getElementById('admin-pin-submit-btn') || (input ? input.nextElementSibling : null);
    const statusEl = this.getOrCreateStatusEl();

    if (input) {
      input.disabled = true;
      input.style.opacity = '0.55';
      input.style.cursor = 'not-allowed';
    }
    if (btn && btn.tagName === 'BUTTON') {
      btn.disabled = true;
      btn.style.opacity = '0.55';
      btn.style.cursor = 'not-allowed';
    }

    if (this.lockoutTimerId) clearInterval(this.lockoutTimerId);

    const updateTimer = () => {
      const remainingMs = lockedUntil - Date.now();
      if (remainingMs <= 0) {
        clearInterval(this.lockoutTimerId);
        this.lockoutTimerId = null;
        this.clearLockoutUI();
        this.saveSecurityState({ failedAttempts: 0, lockedUntil: 0, lastAttemptTime: 0 });
        if (statusEl) {
          statusEl.innerHTML = '<span style="color: #10b981; font-weight: 600;">Lockout expired. You may now enter your passcode.</span>';
        }
        return;
      }

      const totalSec = Math.ceil(remainingMs / 1000);
      const mins = Math.floor(totalSec / 60);
      const secs = totalSec % 60;
      const formatted = mins + ':' + (secs < 10 ? '0' : '') + secs;

      if (statusEl) {
        statusEl.innerHTML = '<span style="color: #ef4444; font-weight: 600; display: inline-block; padding: 0.4rem 0.75rem; background: rgba(239, 68, 68, 0.1); border: 1px solid rgba(239, 68, 68, 0.25); border-radius: 6px;">⛔ Locked for security. Try again in <strong>' + formatted + '</strong></span>';
      }
    };

    updateTimer();
    this.lockoutTimerId = setInterval(updateTimer, 1000);
  },

  clearLockoutUI() {
    if (this.lockoutTimerId) {
      clearInterval(this.lockoutTimerId);
      this.lockoutTimerId = null;
    }
    const input = document.getElementById('admin-pin-input');
    const btn = document.getElementById('admin-pin-submit-btn') || (input ? input.nextElementSibling : null);
    const statusEl = document.getElementById('admin-pin-status');

    if (input) {
      input.disabled = false;
      input.style.opacity = '1';
      input.style.cursor = 'auto';
    }
    if (btn && btn.tagName === 'BUTTON') {
      btn.disabled = false;
      btn.style.opacity = '1';
      btn.style.cursor = 'pointer';
    }
    if (statusEl) {
      statusEl.innerHTML = '';
    }
  },

  getOrCreateStatusEl() {
    let statusEl = document.getElementById('admin-pin-status');
    if (!statusEl) {
      const pinView = document.getElementById('admin-pin-view');
      if (pinView) {
        statusEl = document.createElement('div');
        statusEl.id = 'admin-pin-status';
        statusEl.style.minHeight = '1.4rem';
        statusEl.style.fontSize = '0.84rem';
        statusEl.style.margin = '0.65rem 0 0.85rem';
        statusEl.style.textAlign = 'center';
        const cancelBtn = pinView.querySelector('.btn-outline');
        if (cancelBtn) {
          pinView.insertBefore(statusEl, cancelBtn);
        } else {
          pinView.appendChild(statusEl);
        }
      }
    }
    return statusEl;
  },
  /**
   * Cryptographic SHA-256 One-Way Hashing:
   * Hashes the PIN using the browser's native Web Crypto API.
   * Ensures the plain text PIN is never exposed or readable in client-side code.
   */
  async hashPin(pin) {
    const clean = String(pin || '').trim();
    if (window.crypto && crypto.subtle) {
      const encoder = new TextEncoder();
      const data = encoder.encode(clean);
      const hashBuffer = await crypto.subtle.digest('SHA-256', data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // Fallback hashing for older browsers
    let h = 0;
    for (let i = 0; i < clean.length; i++) {
      h = ((h << 5) - h) + clean.charCodeAt(i);
      h |= 0;
    }
    return String(h);
  },


  getAdminModalHTML() {
    return `
  <div class="admin-modal-overlay" id="admin-modal-overlay">
    <!-- PIN Verification Dialog -->
    <div class="pin-dialog" id="admin-pin-view" style="display: none;">
      <div class="pin-dialog-emblem">👑</div>
      <h3 class="pin-dialog-title">Owner Atelier Portal</h3>
      <p class="pin-dialog-desc">
        Enter your owner passcode to manage live artworks, contacts, bridal bookings, and academy courses.
      </p>
      <div class="pin-input-group">
        <input type="password" id="admin-pin-input" class="form-input pin-input" maxlength="8" placeholder="••••••" />
        <button id="admin-pin-submit-btn" class="btn btn-primary pin-submit-btn" onclick="AdminPortal.verifyPin()">Login</button>
      </div>
      <div id="admin-pin-status" style="min-height: 1.3rem; font-size: 0.82rem; margin-bottom: 0.85rem; font-weight: 500;"></div>
      <button class="btn btn-outline btn-sm pin-cancel-btn" onclick="AdminPortal.close()">Cancel</button>
    </div>

    <!-- Main Full Customization Dashboard -->
    <div class="admin-modal" id="admin-dashboard-view" style="display: none;">
      <div class="admin-header">
        <div class="admin-brand-lockup">
          <div class="admin-emblem-badge">
            <span class="admin-emblem-icon">👑</span>
          </div>
          <div class="admin-title-group">
            <div class="admin-title-row">
              <h3 class="admin-main-title">Sakshi Mehndi</h3>
              <span class="admin-live-badge">
                <span class="admin-pulse-dot"></span> Live Cloud Sync
              </span>
            </div>
            <p class="admin-sub-title">Master Atelier Suite • Real-time Worldwide Publishing</p>
          </div>
        </div>

        <div class="admin-header-actions">
          <div class="admin-quick-jump-box">
            <span class="admin-quick-jump-icon">⚡</span>
            <select id="admin-quick-select" class="admin-modern-select" onchange="AdminPortal.switchTab(this.value)">
              <option value="profile">🏢 Brand &amp; Contacts</option>
              <option value="gallery">🎨 Mehndi Artworks (Upload/Delete)</option>
              <option value="products">🛍️ Shop &amp; Organic Cones</option>
              <option value="services">💍 Bridal &amp; Festive Services</option>
              <option value="hero">✍️ Hero &amp; Website Texts</option>
              <option value="courses">🎓 Academy &amp; Masterclasses</option>
              <option value="reviews">⭐ Customer Reviews</option>
              <option value="google">🌐 Google SEO &amp; Backup</option>
            </select>
          </div>
          <button id="admin-modal-close" class="admin-close-btn" aria-label="Close Admin Modal">✕</button>
        </div>
      </div>

      <nav class="admin-tabs" aria-label="Admin Tabs">
        <button class="admin-tab-btn active" data-tab="profile"><span>🏢 Contacts &amp; Brand</span></button>
        <button class="admin-tab-btn" data-tab="gallery"><span>🎨 Mehndi Artworks</span></button>
        <button class="admin-tab-btn" data-tab="products"><span>🛍️ Henna Shop</span></button>
        <button class="admin-tab-btn" data-tab="services"><span>💍 Bridal Services</span></button>
        <button class="admin-tab-btn" data-tab="hero"><span>✍️ Hero &amp; Texts</span></button>
        <button class="admin-tab-btn" data-tab="courses"><span>🎓 Academy &amp; Courses</span></button>
        <button class="admin-tab-btn" data-tab="reviews"><span>⭐ Reviews</span></button>
        <button class="admin-tab-btn" data-tab="google"><span>🌐 SEO &amp; Backup</span></button>
      </nav>

      <div class="admin-body">
        <!-- TAB 1: PROFILE & CONTACTS -->
        <section class="admin-tab-content active" id="admin-tab-profile">
          <div style="background: rgba(212, 175, 55, 0.08); border: 1px solid rgba(212, 175, 55, 0.25); border-radius: var(--radius-md); padding: 1.25rem; margin-bottom: 1.5rem;">
            <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 0.85rem; flex-wrap: wrap; gap: 0.5rem;">
              <span style="font-size: 0.85rem; font-weight: 700; color: var(--theme-gold-light); text-transform: uppercase; letter-spacing: 0.05em;">
                ✨ Quick Atelier Control Hub (Click to jump directly):
              </span>
              <span style="font-size: 0.75rem; color: var(--theme-text-muted);">Full control of live site elements</span>
            </div>
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 0.75rem;">
              <button type="button" onclick="AdminPortal.switchTab('gallery')" style="display: flex; align-items: center; gap: 0.75rem; padding: 0.85rem 1rem; border-radius: 10px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.15); color: #ffffff; text-align: left; cursor: pointer;">
                <span style="font-size: 1.6rem;">🎨</span>
                <div>
                  <div style="font-weight: 700; font-size: 0.9rem; color: var(--theme-gold);">Mehndi Arts Gallery</div>
                  <div style="font-size: 0.75rem; color: var(--theme-text-muted);">Upload &amp; delete art photos</div>
                </div>
              </button>
              <button type="button" onclick="AdminPortal.switchTab('products')" style="display: flex; align-items: center; gap: 0.75rem; padding: 0.85rem 1rem; border-radius: 10px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.15); color: #ffffff; text-align: left; cursor: pointer;">
                <span style="font-size: 1.6rem;">🛍️</span>
                <div>
                  <div style="font-weight: 700; font-size: 0.9rem; color: var(--theme-gold);">Selling Items</div>
                  <div style="font-size: 0.75rem; color: var(--theme-text-muted);">List, edit &amp; remove products</div>
                </div>
              </button>
              <button type="button" onclick="AdminPortal.switchTab('services')" style="display: flex; align-items: center; gap: 0.75rem; padding: 0.85rem 1rem; border-radius: 10px; background: rgba(255,255,255,0.06); border: 1px solid rgba(255,255,255,0.15); color: #ffffff; text-align: left; cursor: pointer;">
                <span style="font-size: 1.6rem;">💍</span>
                <div>
                  <div style="font-weight: 700; font-size: 0.9rem; color: var(--theme-gold);">Services &amp; Packages</div>
                  <div style="font-size: 0.75rem; color: var(--theme-text-muted);">Add &amp; customize packages</div>
                </div>
              </button>
            </div>
          </div>

          <h4 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--theme-primary); margin-bottom: 1rem;">Business Profile &amp; Contact Information</h4>
          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
            <div class="form-group">
              <label class="form-label">Brand / Business Name</label>
              <input type="text" id="admin-brand-name" class="form-input" />
            </div>
            <div class="form-group">
              <label class="form-label">Lead Artist Name</label>
              <input type="text" id="admin-artist-name" class="form-input" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Brand Tagline / Subtitle</label>
            <input type="text" id="admin-tagline" class="form-input" />
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
            <div class="form-group">
              <label class="form-label">WhatsApp Number (For Orders &amp; Bookings)</label>
              <input type="text" id="admin-whatsapp" class="form-input" placeholder="e.g. 917564969450 (Country code, no +)" />
            </div>
            <div class="form-group">
              <label class="form-label">Display Phone Number</label>
              <input type="text" id="admin-phone" class="form-input" placeholder="+91 75649 69450" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">City &amp; Coverage Area</label>
            <input type="text" id="admin-city" class="form-input" />
          </div>

          <div class="form-group">
            <label class="form-label">Physical Studio Address</label>
            <input type="text" id="admin-address" class="form-input" />
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
            <div class="form-group">
              <label class="form-label">Instagram Profile URL</label>
              <input type="url" id="admin-instagram" class="form-input" placeholder="https://www.instagram.com/mehndiart_sakshi/" />
            </div>
            <div class="form-group">
              <label class="form-label">Instagram Handle</label>
              <input type="text" id="admin-ig-handle" class="form-input" placeholder="@mehndiart_sakshi" />
            </div>
          </div>

          <div class="form-group">
            <label class="form-label">Google Maps Location Link</label>
            <input type="text" id="admin-maps-url" class="form-input" placeholder="e.g. https://maps.app.goo.gl/... or paste Google Maps share link" />
          </div>

          <div class="form-group">
            <label class="form-label">Top Announcement Bar Text</label>
            <input type="text" id="admin-announcement" class="form-input" />
          </div>

          <div class="form-group">
            <label class="form-label">About / Artist Bio</label>
            <textarea id="admin-about-bio" class="form-textarea" rows="3"></textarea>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem;">
            <div class="form-group">
              <label class="form-label">Years of Experience</label>
              <input type="text" id="admin-stat-years" class="form-input" />
            </div>
            <div class="form-group">
              <label class="form-label">Brides Dressed</label>
              <input type="text" id="admin-stat-brides" class="form-input" />
            </div>
            <div class="form-group">
              <label class="form-label">Studio Working Hours</label>
              <input type="text" id="admin-hours" class="form-input" placeholder="e.g. 9:00 AM - 8:00 PM Daily" />
            </div>
          </div>

          <div style="background: var(--theme-bg-surface); padding: 1.15rem; border-radius: var(--radius-sm); border: 1px dashed var(--theme-gold); margin-top: 1.5rem;">
            <h5 style="color: var(--theme-primary); font-size: 0.98rem; font-weight: 700; margin-bottom: 0.35rem;">🔐 Owner Security: Change Dashboard Passcode (PIN)</h5>
            <p style="font-size: 0.8rem; color: var(--theme-text-muted); margin-bottom: 0.75rem;">Set a custom secret PIN to access this Owner Atelier Dashboard safely.</p>
            <div style="display: flex; gap: 0.75rem; align-items: center;">
              <input type="password" id="admin-new-pin" class="form-input" style="max-width: 160px; text-align: center; font-size: 1.1rem; letter-spacing: 0.25em;" placeholder="New PIN" maxlength="8" />
              <button type="button" class="btn btn-gold btn-sm" onclick="AdminPortal.changePin()">Update Passcode</button>
            </div>
          </div>

          <button class="btn btn-primary" onclick="AdminPortal.saveProfile()" style="margin-top: 1.5rem;">
            💾 Save Profile &amp; Apply Live
          </button>
        </section>

        <!-- TAB 2: HERO & ALL WEBSITE TEXTS -->
        <section class="admin-tab-content" id="admin-tab-hero">
          <h4 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--theme-primary); margin-bottom: 0.5rem;">Edit Hero Section &amp; Headlines</h4>
          <p style="font-size: 0.85rem; color: var(--theme-text-muted); margin-bottom: 1.25rem;">Full control over every major heading and text displayed on the homepage.</p>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
            <div class="form-group"><label class="form-label">Hero Badge 1</label><input type="text" id="admin-hero-tag1" class="form-input" /></div>
            <div class="form-group"><label class="form-label">Hero Badge 2</label><input type="text" id="admin-hero-tag2" class="form-input" /></div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem;">
            <div class="form-group"><label class="form-label">Headline First Part</label><input type="text" id="admin-hero-headline-main" class="form-input" /></div>
            <div class="form-group"><label class="form-label">Headline Highlight (Gold)</label><input type="text" id="admin-hero-headline-highlight" class="form-input" /></div>
            <div class="form-group"><label class="form-label">Headline Ending</label><input type="text" id="admin-hero-headline-end" class="form-input" /></div>
          </div>

          <div class="form-group"><label class="form-label">Hero Lead Paragraph Text</label><textarea id="admin-hero-lead" class="form-textarea" rows="3"></textarea></div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: flex-end;">
            <div class="form-group"><label class="form-label">Upload New Hero Photo from Device</label><input type="file" id="hero-image-file" class="form-input" accept="image/*" /></div>
            <div class="form-group"><label class="form-label">Or Hero Image URL</label><input type="text" id="admin-hero-image-url" class="form-input" /></div>
          </div>

          <div style="margin: 0.5rem 0;"><img id="admin-hero-img-preview" src="" alt="Hero Preview" style="display: none; max-height: 120px; border-radius: 8px; border: 1px solid var(--theme-border);" /></div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
            <div class="form-group"><label class="form-label">Floating Card Title</label><input type="text" id="admin-hero-badge-title" class="form-input" /></div>
            <div class="form-group"><label class="form-label">Floating Card Subtitle</label><input type="text" id="admin-hero-badge-text" class="form-input" /></div>
          </div>

          <h5 style="font-family: var(--font-serif); font-size: 1.2rem; color: var(--theme-primary); margin: 1.5rem 0 0.75rem 0;">Customize Section Headings</h5>
          <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem;">
            <div class="form-group"><label class="form-label">Gallery Section Title</label><input type="text" id="admin-sh-gallery-title" class="form-input" /></div>
            <div class="form-group"><label class="form-label">Services Section Title</label><input type="text" id="admin-sh-services-title" class="form-input" /></div>
            <div class="form-group"><label class="form-label">Shop Section Title</label><input type="text" id="admin-sh-shop-title" class="form-input" /></div>
          </div>

          <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
            <div class="form-group"><label class="form-label">Academy Section Title</label><input type="text" id="admin-sh-academy-title" class="form-input" /></div>
            <div class="form-group"><label class="form-label">Reviews Section Title</label><input type="text" id="admin-sh-reviews-title" class="form-input" /></div>
          </div>

          <button class="btn btn-primary" onclick="AdminPortal.saveHeroAndTexts()" style="margin-top: 1rem;">💾 Save All Texts &amp; Apply Live</button>
        </section>

        <!-- TAB 3: MEHNDI ARTS GALLERY MANAGER -->
        <section class="admin-tab-content" id="admin-tab-gallery">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem;">
            <h4 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--theme-primary);">Mehndi Art Gallery Portfolio</h4>
            <button class="btn btn-gold btn-sm" onclick="AdminPortal.resetArtForm()">+ Add New Artwork</button>
          </div>

          <div id="art-form-container" style="background: var(--theme-bg-subtle); padding: 1.35rem; border-radius: var(--radius-md); margin-bottom: 1.5rem; border: 1px solid var(--theme-border);">
            <h5 style="font-weight: 700; color: var(--theme-primary); margin-bottom: 0.75rem;" id="art-form-title">Add or Edit Mehndi Artwork</h5>
            <form onsubmit="AdminPortal.saveArtwork(event)">
              <input type="hidden" id="art-edit-id" />
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                <div class="form-group">
                  <label class="form-label">Artwork Title <span style="font-weight: normal; color: var(--theme-text-muted);">(Optional)</span></label>
                  <input type="text" id="art-title-input" class="form-input" placeholder="Optional — e.g. Royal Bridal Jaal (or leave blank)" />
                </div>
                <div class="form-group">
                  <label class="form-label">Category</label>
                  <select id="art-category-input" class="form-select">
                    <option value="bridal">👰 Bridal Couture</option>
                    <option value="customer">📸 Customer's Gallery (Real Brides)</option>
                    <option value="arabic">🌿 Arabic &amp; Gulf Flow</option>
                    <option value="minimal">🌸 Lotus Mandala &amp; Minimal</option>
                    <option value="feet">🦶 Bridal Feet &amp; Payal</option>
                    <option value="festive">🎉 Festive &amp; Sangeet</option>
                    <option value="jewelry">💍 Finger &amp; Jewelry Art</option>
                  </select>
                </div>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                <div class="form-group"><label class="form-label">Category Label (Display badge)</label><input type="text" id="art-catlabel-input" class="form-input" placeholder="e.g. Bridal Full Hand" /></div>
                <div class="form-group"><label class="form-label">Tags (comma-separated)</label><input type="text" id="art-tags-input" class="form-input" placeholder="Bridal, Peacock, Royal, Jaal" /></div>
              </div>

              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: flex-end;">
                <div class="form-group">
                  <label class="form-label">Upload Photo(s) from Device <span style="font-weight: 700; color: var(--theme-gold);">(Select Multiple Photos!)</span></label>
                  <input type="file" id="art-image-file" class="form-input" accept="image/*" multiple />
                </div>
                <div class="form-group">
                  <label class="form-label">Or Image URL</label>
                  <input type="text" id="art-image-url" class="form-input" placeholder="assets/images/bridal_hero.jpg" />
                </div>
              </div>

              <div id="art-multi-preview" style="display: none; margin: 0.6rem 0; padding: 0.75rem; background: var(--theme-bg-subtle); border-radius: 8px; border: 1.5px dashed var(--theme-gold);"></div>
              <div style="margin: 0.5rem 0;"><img id="art-img-preview" src="" alt="Preview" style="display: none; max-height: 120px; border-radius: 6px; border: 1px solid var(--theme-border);" /></div>

              <div class="form-group">
                <label class="form-label">Design Description <span style="font-weight: normal; color: var(--theme-text-muted);">(Optional)</span></label>
                <textarea id="art-desc-input" class="form-textarea" rows="2" placeholder="Optional description — or leave completely blank..."></textarea>
              </div>

              <div style="display: flex; gap: 0.75rem;">
                <button type="submit" class="btn btn-primary btn-sm"><span id="art-form-btn-text">Add Artwork</span></button>
                <button type="button" class="btn btn-outline btn-sm" onclick="AdminPortal.resetArtForm()">Clear</button>
              </div>
            </form>
          </div>

          <table class="admin-table">
            <thead><tr><th>Thumb</th><th>Title &amp; Category</th><th>Actions</th></tr></thead>
            <tbody id="admin-gallery-list"></tbody>
          </table>
        </section>

        <!-- TAB 4: SHOP ITEMS & CONES MANAGER -->
        <section class="admin-tab-content" id="admin-tab-products">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem;">
            <h4 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--theme-primary);">Shop Items &amp; Products</h4>
            <button class="btn btn-gold btn-sm" onclick="AdminPortal.resetProductForm()">+ Add New Product</button>
          </div>

          <div id="prod-form-container" style="background: var(--theme-bg-subtle); padding: 1.35rem; border-radius: var(--radius-md); margin-bottom: 1.5rem; border: 1px solid var(--theme-border);">
            <h5 style="font-weight: 700; color: var(--theme-primary); margin-bottom: 0.75rem;" id="prod-form-title">Add or Edit Product</h5>
            <form onsubmit="AdminPortal.saveProduct(event)">
              <input type="hidden" id="prod-edit-id" />
              <div class="form-group"><label class="form-label">Product Name *</label><input type="text" id="prod-name-input" class="form-input" placeholder="e.g. Organic Sojat Bridal Cones (Pack of 5)" required /></div>
              <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem;">
                <div class="form-group"><label class="form-label">Pack Size / Quantity</label><input type="text" id="prod-weight-input" class="form-input" placeholder="e.g. Pack of 5 Cones (30g each)" /></div>
                <div class="form-group"><label class="form-label">Freshness / Shelf Life</label><input type="text" id="prod-shelf-input" class="form-input" placeholder="e.g. Keep frozen up to 6 months" /></div>
                <div class="form-group"><label class="form-label">Product Badge</label><input type="text" id="prod-badge-input" class="form-input" placeholder="Bestseller / 100% Organic" /></div>
              </div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                <div class="form-group">
                  <label class="form-label">Category</label>
                  <select id="prod-category-input" class="form-select">
                    <option value="cones">Henna Cones</option>
                    <option value="powder">Henna Powder</option>
                    <option value="oils">Essential Oils</option>
                    <option value="tools">Practice Boards &amp; Tools</option>
                    <option value="kits">Master Toolkits</option>
                  </select>
                </div>
                <div class="form-group" style="display: flex; align-items: center; gap: 0.5rem; margin-top: 1.8rem;">
                  <input type="checkbox" id="prod-stock-input" checked style="width: 18px; height: 18px;" />
                  <label class="form-label" for="prod-stock-input" style="margin-bottom: 0;">Currently In Stock</label>
                </div>
              </div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: flex-end;">
                <div class="form-group"><label class="form-label">Upload Product Photo</label><input type="file" id="prod-image-file" class="form-input" accept="image/*" /></div>
                <div class="form-group"><label class="form-label">Or Image URL</label><input type="text" id="prod-image-url" class="form-input" placeholder="assets/images/henna_cones.jpg" /></div>
              </div>
              <div style="margin: 0.5rem 0;"><img id="prod-img-preview" src="" alt="Preview" style="display: none; max-height: 120px; border-radius: 6px; border: 1px solid var(--theme-border);" /></div>
              <div class="form-group"><label class="form-label">Product Description</label><textarea id="prod-desc-input" class="form-textarea" rows="2" placeholder="Details about ingredients, stain performance, packaging..."></textarea></div>
              <div style="display: flex; gap: 0.75rem;">
                <button type="submit" class="btn btn-primary btn-sm"><span id="prod-form-btn-text">Add Product</span></button>
                <button type="button" class="btn btn-outline btn-sm" onclick="AdminPortal.resetProductForm()">Clear</button>
              </div>
            </form>
          </div>

          <table class="admin-table">
            <thead><tr><th>Thumb</th><th>Product &amp; Specs</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody id="admin-products-list"></tbody>
          </table>
        </section>

        <!-- TAB 5: SERVICES & PACKAGES MANAGER -->
        <section class="admin-tab-content" id="admin-tab-services">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem;">
            <h4 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--theme-primary);">Services &amp; Packages Manager</h4>
            <button class="btn btn-gold btn-sm" onclick="AdminPortal.resetServiceForm()">+ Add New Service</button>
          </div>

          <div id="srv-form-container" style="background: var(--theme-bg-subtle); padding: 1.35rem; border-radius: var(--radius-md); margin-bottom: 1.5rem; border: 1px solid var(--theme-border);">
            <h5 style="font-weight: 700; color: var(--theme-primary); margin-bottom: 0.75rem;">Add or Edit Service Package</h5>
            <form onsubmit="AdminPortal.saveService(event)">
              <input type="hidden" id="srv-edit-id" />
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem;">
                <div class="form-group"><label class="form-label">Service Title *</label><input type="text" id="srv-title-input" class="form-input" placeholder="e.g. Haute Couture Bridal Mehndi" required /></div>
                <div class="form-group"><label class="form-label">Subtitle / Occasion Focus</label><input type="text" id="srv-subtitle-input" class="form-input" placeholder="e.g. Personalized Wedding Storytelling" /></div>
              </div>
              <div class="form-group"><label class="form-label">Duration</label><input type="text" id="srv-duration-input" class="form-input" placeholder="e.g. 4 - 6 Hours" /></div>
              <div class="form-group"><label class="form-label">Service Description</label><textarea id="srv-desc-input" class="form-textarea" rows="2"></textarea></div>
              <div class="form-group"><label class="form-label">Features Included (One per line)</label><textarea id="srv-features-input" class="form-textarea" rows="3" placeholder="Both hands up to mid-forearm&#10;Intricate traditional jaal &amp; mandalas&#10;Feet up to ankle"></textarea></div>
              <div style="display: flex; gap: 0.75rem;">
                <button type="submit" class="btn btn-primary btn-sm"><span id="srv-form-btn-text">Add Service</span></button>
                <button type="button" class="btn btn-outline btn-sm" onclick="AdminPortal.resetServiceForm()">Clear</button>
              </div>
            </form>
          </div>

          <table class="admin-table">
            <thead><tr><th>Service &amp; Duration</th><th>Actions</th></tr></thead>
            <tbody id="admin-services-list"></tbody>
          </table>
        </section>

        <!-- TAB 6: TEACH / ACADEMY COURSES MANAGER -->
        <section class="admin-tab-content" id="admin-tab-courses">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem;">
            <h4 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--theme-primary);">Teach &amp; Academy Masterclasses</h4>
            <button class="btn btn-gold btn-sm" onclick="AdminPortal.resetCourseForm()">+ Add New Course</button>
          </div>

          <div id="course-form-container" style="background: var(--theme-bg-subtle); padding: 1.35rem; border-radius: var(--radius-md); margin-bottom: 1.5rem; border: 1px solid var(--theme-border);">
            <h5 style="font-weight: 700; color: var(--theme-primary); margin-bottom: 0.75rem;">Add or Edit Course</h5>
            <form onsubmit="AdminPortal.saveCourse(event)">
              <input type="hidden" id="course-edit-id" />
              <div class="form-group"><label class="form-label">Course Title *</label><input type="text" id="course-title-input" class="form-input" placeholder="e.g. Complete Bridal Artist Certification" required /></div>
              <div style="display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 1rem;">
                <div class="form-group"><label class="form-label">Next Batch / Schedule</label><input type="text" id="course-fee-input" class="form-input" placeholder="Starts 1st of Next Month" /></div>
                <div class="form-group"><label class="form-label">Duration</label><input type="text" id="course-duration-input" class="form-input" placeholder="4 Weeks (16 Sessions)" /></div>
                <div class="form-group"><label class="form-label">Mode</label><input type="text" id="course-mode-input" class="form-input" placeholder="Studio &amp; Live Online" /></div>
              </div>
              <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; align-items: flex-end;">
                <div class="form-group"><label class="form-label">Upload Course Thumbnail</label><input type="file" id="course-image-file" class="form-input" accept="image/*" /></div>
                <div class="form-group"><label class="form-label">Or Image URL</label><input type="text" id="course-image-url" class="form-input" placeholder="assets/images/teach_mehndi.jpg" /></div>
              </div>
              <div style="margin: 0.5rem 0;"><img id="course-img-preview" src="" alt="Preview" style="display: none; max-height: 120px; border-radius: 6px; border: 1px solid var(--theme-border);" /></div>
              <div class="form-group"><label class="form-label">Course Description</label><textarea id="course-desc-input" class="form-textarea" rows="2"></textarea></div>
              <div class="form-group"><label class="form-label">Syllabus Highlights (One topic per line)</label><textarea id="course-syllabus-input" class="form-textarea" rows="3"></textarea></div>
              <div style="display: flex; gap: 0.75rem;">
                <button type="submit" class="btn btn-primary btn-sm"><span id="course-form-btn-text">Add Course</span></button>
                <button type="button" class="btn btn-outline btn-sm" onclick="AdminPortal.resetCourseForm()">Clear</button>
              </div>
            </form>
          </div>

          <table class="admin-table">
            <thead><tr><th>Thumb</th><th>Course Details</th><th>Actions</th></tr></thead>
            <tbody id="admin-courses-list"></tbody>
          </table>
        </section>

        <!-- TAB 7: CUSTOMER REVIEWS MANAGER -->
        <section class="admin-tab-content" id="admin-tab-reviews">
          <div style="display: flex; align-items: center; justify-content: space-between; margin-bottom: 1rem;">
            <h4 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--theme-primary);">Client Reviews &amp; Testimonials</h4>
            <span style="font-size: 0.85rem; color: var(--theme-text-muted);">Manage bride reviews and student feedback</span>
          </div>
          <table class="admin-table">
            <thead><tr><th>Review Details</th><th>Action</th></tr></thead>
            <tbody id="admin-reviews-list"></tbody>
          </table>
        </section>

        <!-- TAB 8: GOOGLE SEARCH & DATA BACKUP -->
        <section class="admin-tab-content" id="admin-tab-google">
          <h4 style="font-family: var(--font-serif); font-size: 1.35rem; color: var(--theme-primary); margin-bottom: 0.5rem;">Google Search Visibility &amp; Data Hub</h4>
          <p style="font-size: 0.88rem; color: var(--theme-text-muted); margin-bottom: 1.5rem;">Manage Google Search indexing, Maps ranking signals, and backup all your live atelier data.</p>

          <div style="display: flex; flex-direction: column; gap: 1rem; margin-bottom: 2rem;">
            <div style="background: var(--theme-bg-subtle); padding: 1.25rem; border-radius: var(--radius-md); border-left: 4px solid var(--theme-gold);">
              <h5 style="font-weight: 700; color: var(--theme-primary); margin-bottom: 0.25rem;">Step 1: Google Search Console &amp; Sitemap</h5>
              <p style="font-size: 0.88rem; color: var(--theme-text-muted);">Open <a href="https://search.google.com/search-console" target="_blank" rel="noopener" style="color: var(--theme-gold); text-decoration: underline;">Google Search Console</a>, submit <code>sitemap.xml</code>, and use URL Inspection on the homepage to refresh Sakshi Mehndi title and schema.</p>
            </div>
            <div style="background: var(--theme-bg-subtle); padding: 1.25rem; border-radius: var(--radius-md); border-left: 4px solid var(--theme-gold);">
              <h5 style="font-weight: 700; color: var(--theme-primary); margin-bottom: 0.25rem;">Step 2: Google Business Profile (Local #1 Ranking)</h5>
              <p style="font-size: 0.88rem; color: var(--theme-text-muted);">Keep your <a href="https://business.google.com" target="_blank" rel="noopener" style="color: var(--theme-gold); text-decoration: underline;">Google Business Profile</a> primary category set to <strong>Mehndi Designer</strong>, link your website URL, upload fresh bridal photos weekly, and reply to every review mentioning Hazaribagh.</p>
            </div>
          </div>

          <div style="border-top: 1px solid var(--theme-border); padding-top: 1.5rem;">
            <h5 style="font-weight: 700; color: var(--theme-primary); margin-bottom: 0.75rem;">Website Backup &amp; Synchronization</h5>
            <div style="display: flex; flex-wrap: wrap; gap: 0.75rem;">
              <button class="btn btn-primary btn-sm" onclick="AdminPortal.copyDataAsJson()"><span>📋 Copy Full Site Data as JSON</span></button>
              <button class="btn btn-gold btn-sm" onclick="AdminPortal.exportData()"><span>💾 Export All Data (JSON Backup)</span></button>
              <label class="btn btn-outline btn-sm" style="cursor: pointer;"><span>📥 Import Backup File</span><input type="file" accept=".json" onchange="AdminPortal.importData(event)" style="display: none;" /></label>
              <button class="btn btn-sm" style="background: #ba1a1a; color: white;" onclick="AdminPortal.resetAllDefaults()"><span>⚠️ Reset to Demo Defaults</span></button>
            </div>
          </div>
        </section>
      </div>

      <div class="admin-footer">
        <span style="font-size: 0.82rem; color: var(--theme-text-muted);">Changes sync live with Cloud Firestore</span>
        <button class="btn btn-primary btn-sm" onclick="AdminPortal.close()">Done &amp; Close</button>
      </div>
    </div>
  </div>`;
  },

  ensureModalDOM() {
    if (!document.getElementById('admin-modal-overlay')) {
      document.body.insertAdjacentHTML('beforeend', this.getAdminModalHTML());
    }
  },

  init() {
    this.ensureModalDOM();
    this.bindEvents();
    // Auto-open PIN prompt immediately upon dynamic loading
    setTimeout(() => this.open(), 80);
  },

  bindEvents() {
    // 1. Modal Close handlers
    const closeBtn = document.getElementById('admin-modal-close');
    if (closeBtn) closeBtn.addEventListener('click', () => this.close());

    const overlay = document.getElementById('admin-modal-overlay');
    if (overlay) {
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) this.close();
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && overlay && overlay.classList.contains('open')) {
        this.close();
      }
    });

    // 2. Fast Enter-key submit on PIN input
    const pinInput = document.getElementById('admin-pin-input');
    if (pinInput) {
      pinInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          this.verifyPin();
        }
      });
    }

    // 3. Tab Navigation
    document.querySelectorAll('.admin-tab-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        const targetTab = btn.getAttribute('data-tab');
        this.switchTab(targetTab);
      });
    });

    // 4. Smart Image Upload Handlers with Automatic Compression
    this.setupCompressedImagePicker('hero-image-file', 'admin-hero-image-url', 'admin-hero-img-preview');
    this.setupArtImagePicker();
    this.setupCompressedImagePicker('prod-image-file', 'prod-image-url', 'prod-img-preview');
    this.setupCompressedImagePicker('course-image-file', 'course-image-url', 'course-img-preview');
  },

  open() {
    const overlay = document.getElementById('admin-modal-overlay');
    if (!overlay) return;

    if (!this.isAuthenticated) {
      this.showPinPrompt();
    } else {
      this.showDashboard();
    }

    overlay.classList.add('open');
  },

  close() {
    const overlay = document.getElementById('admin-modal-overlay');
    if (overlay) overlay.classList.remove('open');
  },

    showPinPrompt() {
    const pinView = document.getElementById('admin-pin-view');
    const dashView = document.getElementById('admin-dashboard-view');
    if (pinView) pinView.style.display = 'block';
    if (dashView) dashView.style.display = 'none';

    const isLocked = this.checkLockoutState();
    const pinInput = document.getElementById('admin-pin-input');
    if (pinInput && !isLocked) {
      pinInput.value = '';
      setTimeout(() => pinInput.focus(), 150);
    }
  },

    async verifyPin() {
    const state = this.getSecurityState();
    const now = Date.now();

    // 1. Enforce lockout timer
    if (state.lockedUntil && now < state.lockedUntil) {
      this.applyLockoutUI(state.lockedUntil);
      showToast("Security lockout active. Please wait for the timer to expire.");
      return;
    }

    // 2. Throttle against automated script execution (minimum 750ms between attempts)
    if (now - state.lastAttemptTime < 750) {
      showToast("Please wait a moment before trying again.");
      return;
    }

    const input = document.getElementById('admin-pin-input');
    const entered = input ? input.value.trim() : '';
    if (!entered) return;

    const enteredHash = await this.hashPin(entered);
    const savedHash = localStorage.getItem('mehndi_admin_pin_hash') || this.DEFAULT_PIN_HASH;
    
    // Smooth automatic upgrade if user previously had an unhashed pin in localStorage
    const legacyPin = localStorage.getItem('mehndi_admin_pin');
    const isLegacyMatch = legacyPin && entered === legacyPin;

    if (enteredHash === savedHash || isLegacyMatch) {
      if (isLegacyMatch) {
        localStorage.setItem('mehndi_admin_pin_hash', enteredHash);
        localStorage.removeItem('mehndi_admin_pin');
      }
      // Reset security state on success
      this.saveSecurityState({ failedAttempts: 0, lockedUntil: 0, lastAttemptTime: now });
      this.clearLockoutUI();
      this.isAuthenticated = true;
      this.showDashboard();
      showToast("Access Granted! Welcome to Owner Atelier Dashboard 👑");
    } else {
      const newFailed = state.failedAttempts + 1;
      const statusEl = this.getOrCreateStatusEl();

      if (newFailed >= this.MAX_FAILED_ATTEMPTS) {
        const lockedUntil = now + this.LOCKOUT_DURATION_MS;
        this.saveSecurityState({ failedAttempts: newFailed, lockedUntil, lastAttemptTime: now });
        this.applyLockoutUI(lockedUntil);
        showToast("⛔ Maximum attempts exceeded. Locked for 15 minutes.");
      } else {
        const remaining = this.MAX_FAILED_ATTEMPTS - newFailed;
        this.saveSecurityState({ failedAttempts: newFailed, lockedUntil: 0, lastAttemptTime: now });
        showToast('Incorrect passcode. ' + remaining + ' attempt' + (remaining === 1 ? '' : 's') + ' remaining.');
        if (statusEl) {
          statusEl.innerHTML = '<span style="color: #ef4444; font-size: 0.82rem; font-weight: 600;">Incorrect passcode. ' + remaining + ' attempt' + (remaining === 1 ? '' : 's') + ' remaining before 15-min lockout.</span>';
        }
        if (input) input.select();
      }
    }
  },

  async changePin() {
    const pinInput = document.getElementById('admin-new-pin');
    const newPin = pinInput ? pinInput.value.trim() : '';
    if (!newPin || newPin.length < 4) {
      showToast("Please enter a PIN with at least 4 digits");
      return;
    }

    const hashed = await this.hashPin(newPin);
    localStorage.setItem('mehndi_admin_pin_hash', hashed);
    localStorage.removeItem('mehndi_admin_pin');
    if (pinInput) pinInput.value = '';
    showToast("Owner Passcode updated securely! 🔐");
  },


  /**
   * Optimized Data Sync Engine:
   * Saves to LocalStorage/IndexedDB/Firestore, triggers a single live re-render,
   * and displays one clean status toast without duplicate notifications.
   */
  saveAndSync(currentData, successMessage) {
    if (DataService.save(currentData, { silentToast: true })) {
      showToast(successMessage || "Saved & Synced Live Worldwide! 🌐");
      return true;
    }
    showToast("Error saving data. Storage might be full.");
    return false;
  },

  showDashboard() {
    const pinView = document.getElementById('admin-pin-view');
    const dashView = document.getElementById('admin-dashboard-view');
    if (pinView) pinView.style.display = 'none';
    if (dashView) dashView.style.display = 'flex';

    // Populate all forms with live data
    this.loadProfileForm();
    this.loadHeroAndTextForm();
    this.renderAdminGalleryList();
    this.renderAdminProductsList();
    this.renderAdminServicesList();
    this.renderAdminCoursesList();
    this.renderAdminReviewsList();

    // Default to active tab
    const activeBtn = document.querySelector('.admin-tab-btn.active');
    const initialTab = activeBtn ? activeBtn.getAttribute('data-tab') : 'profile';
    this.switchTab(initialTab);
  },

  switchTab(tabId) {
    if (!tabId) return;

    // Update Tab Buttons
    document.querySelectorAll('.admin-tab-btn').forEach(btn => {
      const match = btn.getAttribute('data-tab') === tabId;
      btn.classList.toggle('active', match);
      if (match && btn.scrollIntoView) {
        btn.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    });

    // Update Tab Content Panes
    document.querySelectorAll('.admin-tab-content').forEach(content => {
      content.classList.toggle('active', content.id === `admin-tab-${tabId}`);
    });

    // Synchronize Quick Dropdown Selector
    const select = document.getElementById('admin-quick-select');
    if (select && select.value !== tabId) {
      select.value = tabId;
    }

    // Synchronize Quick Action Pills
    document.querySelectorAll('.admin-quick-pill').forEach(pill => {
      const onclickAttr = pill.getAttribute('onclick') || '';
      pill.classList.toggle('active', onclickAttr.includes(`'${tabId}'`));
    });

    // Reset scroll position to top of content
    const body = document.querySelector('.admin-body');
    if (body) {
      body.scrollTop = 0;
    }
  },

  /**
   * Automatic Image Compressor: converts large photos into lightweight ~100KB Web-optimized JPEGs
   * Prevents LocalStorage Quota limits while maintaining high clarity!
   */
  setupCompressedImagePicker(fileInputId, urlInputId, previewImgId) {
    const fileInput = document.getElementById(fileInputId);
    const urlInput = document.getElementById(urlInputId);
    const preview = document.getElementById(previewImgId);

    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) return;

        showToast("Processing & optimizing photo...");

        const reader = new FileReader();
        reader.onload = (event) => {
          const img = new Image();
          img.onload = () => {
            const canvas = document.createElement('canvas');
            const maxDim = 1100;
            let width = img.width;
            let height = img.height;

            if (width > maxDim || height > maxDim) {
              if (width > height) {
                height = Math.round((height * maxDim) / width);
                width = maxDim;
              } else {
                width = Math.round((width * maxDim) / height);
                height = maxDim;
              }
            }

            canvas.width = width;
            canvas.height = height;
            const ctx = canvas.getContext('2d');
            ctx.drawImage(img, 0, 0, width, height);

            const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.84);
            if (urlInput) urlInput.value = compressedDataUrl;
            if (preview) {
              preview.src = compressedDataUrl;
              preview.style.display = 'block';
            }
            showToast("Photo ready! ✨");
          };
          img.src = event.target.result;
        };
        reader.readAsDataURL(file);
      });
    }

    if (urlInput && preview) {
      urlInput.addEventListener('input', () => {
        if (urlInput.value) {
          preview.src = urlInput.value;
          preview.style.display = 'block';
        } else {
          preview.style.display = 'none';
        }
      });
    }
  },

  /* ==========================================================================
     TAB 1: CONTACTS & BRAND PROFILE
     ========================================================================== */
  loadProfileForm() {
    const p = AppState.data.profile || {};
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };

    setVal('admin-brand-name', p.brandName);
    setVal('admin-artist-name', p.artistName);
    setVal('admin-tagline', p.tagline);
    setVal('admin-phone', p.phone);
    setVal('admin-whatsapp', p.whatsapp);
    setVal('admin-city', p.city);
    setVal('admin-address', p.address);
    setVal('admin-hours', p.workingHours);
    setVal('admin-instagram', p.instagram);
    setVal('admin-ig-handle', p.instagramHandle);
    setVal('admin-maps-url', p.googleMapsUrl);
    setVal('admin-announcement', p.announcement);
    setVal('admin-about-bio', p.aboutBio);
    setVal('admin-stat-years', p.yearsExperience);
    setVal('admin-stat-brides', p.bridesDressed);
  },

  saveProfile() {
    const getVal = (id) => {
      const el = document.getElementById(id);
      return el ? el.value.trim() : '';
    };

    const current = DataService.load();
    current.profile = {
      ...current.profile,
      brandName: getVal('admin-brand-name') || current.profile.brandName,
      artistName: getVal('admin-artist-name') || current.profile.artistName,
      tagline: getVal('admin-tagline') || current.profile.tagline,
      phone: getVal('admin-phone') || current.profile.phone,
      whatsapp: getVal('admin-whatsapp') || current.profile.whatsapp,
      city: getVal('admin-city') || current.profile.city,
      address: getVal('admin-address') || current.profile.address,
      workingHours: getVal('admin-hours') || current.profile.workingHours,
      instagram: getVal('admin-instagram') || current.profile.instagram,
      instagramHandle: getVal('admin-ig-handle') || current.profile.instagramHandle,
      googleMapsUrl: (() => {
        let raw = getVal('admin-maps-url');
        if (!raw) return current.profile.googleMapsUrl;
        // Extract src if iframe was pasted
        const iframeMatch = raw.match(/src=["'](.*?)["']/);
        if (iframeMatch) return iframeMatch[1];
        // Extract URL if full Google Maps share message was pasted
        const urlMatch = raw.match(/(https?:\/\/[^\s]+)/);
        if (urlMatch) return urlMatch[1];
        if (!raw.startsWith('http://') && !raw.startsWith('https://')) {
          return 'https://' + raw;
        }
        return raw;
      })(),
      announcement: getVal('admin-announcement') || current.profile.announcement,
      aboutBio: getVal('admin-about-bio') || current.profile.aboutBio,
      yearsExperience: getVal('admin-stat-years') || current.profile.yearsExperience,
      bridesDressed: getVal('admin-stat-brides') || current.profile.bridesDressed
    };

    this.saveAndSync(current, "Profile & Contact details saved live! 🎉");
  },

  /* ==========================================================================
     TAB 2: HERO & WEBSITE TEXTS (FULL CONTROL)
     ========================================================================== */
  loadHeroAndTextForm() {
    const h = AppState.data.hero || {};
    const setVal = (id, val) => {
      const el = document.getElementById(id);
      if (el) el.value = val || '';
    };

    setVal('admin-hero-tag1', h.tag1);
    setVal('admin-hero-tag2', h.tag2);
    setVal('admin-hero-headline-main', h.headlineMain);
    setVal('admin-hero-headline-highlight', h.headlineHighlight);
    setVal('admin-hero-headline-end', h.headlineEnd);
    setVal('admin-hero-lead', h.lead);
    setVal('admin-hero-image-url', h.image);
    setVal('admin-hero-badge-title', h.badgeTitle);
    setVal('admin-hero-badge-text', h.badgeText);

    const prev = document.getElementById('admin-hero-img-preview');
    if (prev && h.image) {
      prev.src = h.image;
      prev.style.display = 'block';
    }

    // Section Titles
    const sh = AppState.data.sectionHeaders || {};
    setVal('admin-sh-gallery-title', sh.gallery?.title);
    setVal('admin-sh-services-title', sh.services?.title);
    setVal('admin-sh-shop-title', sh.shop?.title);
    setVal('admin-sh-academy-title', sh.academy?.title);
    setVal('admin-sh-reviews-title', sh.reviews?.title);
  },

  saveHeroAndTexts() {
    const getVal = (id) => {
      const el = document.getElementById(id);
      return el ? el.value.trim() : '';
    };

    const current = DataService.load();
    current.hero = {
      ...current.hero,
      tag1: getVal('admin-hero-tag1') || current.hero.tag1,
      tag2: getVal('admin-hero-tag2') || current.hero.tag2,
      headlineMain: getVal('admin-hero-headline-main') || current.hero.headlineMain,
      headlineHighlight: getVal('admin-hero-headline-highlight') || current.hero.headlineHighlight,
      headlineEnd: getVal('admin-hero-headline-end') || current.hero.headlineEnd,
      lead: getVal('admin-hero-lead') || current.hero.lead,
      image: getVal('admin-hero-image-url') || current.hero.image,
      badgeTitle: getVal('admin-hero-badge-title') || current.hero.badgeTitle,
      badgeText: getVal('admin-hero-badge-text') || current.hero.badgeText
    };

    current.sectionHeaders = current.sectionHeaders || {};
    const updateHeaderTitle = (key, inputId) => {
      const val = getVal(inputId);
      if (val) {
        current.sectionHeaders[key] = current.sectionHeaders[key] || {};
        current.sectionHeaders[key].title = val;
      }
    };
    updateHeaderTitle('gallery', 'admin-sh-gallery-title');
    updateHeaderTitle('services', 'admin-sh-services-title');
    updateHeaderTitle('shop', 'admin-sh-shop-title');
    updateHeaderTitle('academy', 'admin-sh-academy-title');
    updateHeaderTitle('reviews', 'admin-sh-reviews-title');

    this.saveAndSync(current, "Hero section & page texts updated live! ✨");
  },

  /* ==========================================================================
     TAB 3: GALLERY ARTS MANAGER (ADD, UPLOAD, EDIT, DELETE)
     ========================================================================== */
  renderAdminGalleryList() {
    const list = document.getElementById('admin-gallery-list');
    if (!list) return;

    const esc = typeof escapeHtml === 'function' ? escapeHtml : (v => String(v ?? ''));
    const escAttr = typeof escapeAttr === 'function' ? escapeAttr : esc;
    const items = AppState.data.gallery || [];
    if (items.length === 0) {
      list.innerHTML = `<tr><td colspan="3" style="text-align:center; padding: 1.5rem; color: var(--theme-text-muted);">No artworks yet. Add your first artwork using the form above!</td></tr>`;
      return;
    }

    list.innerHTML = items.map(item => {
      const displayTitle = item.title || item.categoryLabel || 'Bespoke Design';
      return `
      <tr>
        <td style="width: 70px;">
          <img src="${escAttr(item.image)}" alt="${escAttr(displayTitle)}" style="width: 58px; height: 58px; border-radius: 8px; object-fit: cover; border: 1px solid var(--theme-border);" />
        </td>
        <td>
          <div style="font-weight: 700; color: var(--theme-text-main); font-size: 0.95rem;">${esc(displayTitle)}</div>
          <div style="font-size: 0.78rem; color: var(--theme-gold); font-weight: 600;">${esc(item.categoryLabel || item.category)}</div>
          <div style="font-size: 0.75rem; color: var(--theme-text-muted); margin-top: 0.2rem;">${esc((item.tags || []).join(', '))}</div>
        </td>
        <td style="width: 140px; text-align: right;">
          <div style="display: flex; gap: 0.45rem; justify-content: flex-end;">
            <button class="btn btn-outline btn-sm" onclick="AdminPortal.editArtwork('${escAttr(item.id)}')" title="Edit artwork details">✏️ Edit</button>
            <button class="btn btn-sm" style="background: #ba1a1a; color: white;" onclick="AdminPortal.deleteArtwork('${escAttr(item.id)}')" title="Remove artwork">🗑️ Delete</button>
          </div>
        </td>
      </tr>
    `;
    }).join('');
  },

  pendingArtImages: [],

  setupArtImagePicker() {
    const fileInput = document.getElementById('art-image-file');
    const urlInput = document.getElementById('art-image-url');
    const preview = document.getElementById('art-img-preview');
    const multiPreview = document.getElementById('art-multi-preview');
    const btnText = document.getElementById('art-form-btn-text');

    if (!fileInput) return;

    fileInput.addEventListener('change', async (e) => {
      const files = Array.from(e.target.files || []);
      if (!files.length) return;

      this.pendingArtImages = [];

      if (files.length === 1) {
        showToast("Processing photo...");
        const dataUrl = await this.compressSingleImage(files[0]);
        this.pendingArtImages = [dataUrl];
        if (urlInput) urlInput.value = dataUrl;
        if (preview) {
          preview.src = dataUrl;
          preview.style.display = 'block';
        }
        if (multiPreview) multiPreview.style.display = 'none';
        if (btnText) btnText.textContent = 'Add Artwork';
        showToast("Photo ready! ✨");
      } else {
        showToast(`Processing & optimizing ${files.length} photos...`);
        if (preview) preview.style.display = 'none';
        if (urlInput) urlInput.value = '';

        const compressedList = await Promise.all(
          files.map(file => this.compressSingleImage(file))
        );
        this.pendingArtImages = compressedList;

        if (multiPreview) {
          multiPreview.innerHTML = `
            <div style="font-weight: 700; color: var(--theme-gold); margin-bottom: 0.5rem; font-size: 0.88rem;">
              📸 ${compressedList.length} Photos Selected for Bulk Upload:
            </div>
            <div style="display: flex; gap: 0.5rem; overflow-x: auto; padding-bottom: 0.5rem;">
              ${compressedList.map((url, i) => `
                <img src="${url}" alt="Selected ${i + 1}" style="width: 54px; height: 54px; border-radius: 6px; object-fit: cover; border: 1.5px solid var(--theme-gold); flex-shrink: 0;" />
              `).join('')}
            </div>
          `;
          multiPreview.style.display = 'block';
        }

        if (btnText) {
          btnText.textContent = `+ Upload All ${compressedList.length} Artworks`;
        }
        showToast(`All ${files.length} photos ready for upload! 🎨`);
      }
    });

    if (urlInput && preview) {
      urlInput.addEventListener('input', () => {
        if (urlInput.value) {
          this.pendingArtImages = [urlInput.value];
          preview.src = urlInput.value;
          preview.style.display = 'block';
          if (multiPreview) multiPreview.style.display = 'none';
        } else {
          this.pendingArtImages = [];
          preview.style.display = 'none';
        }
      });
    }
  },

  compressSingleImage(file) {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = (event) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const maxDim = 720; // Crisp Retina quality while keeping photos to ~35KB
          let width = img.width;
          let height = img.height;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, width, height);
          resolve(canvas.toDataURL('image/jpeg', 0.70));
        };
        img.src = event.target.result;
      };
      reader.readAsDataURL(file);
    });
  },

  resetArtForm() {
    this.pendingArtImages = [];
    document.getElementById('art-edit-id').value = '';
    document.getElementById('art-title-input').value = '';
    document.getElementById('art-category-input').value = 'bridal';
    document.getElementById('art-catlabel-input').value = 'Bridal Couture';
    document.getElementById('art-image-url').value = '';
    const fileEl = document.getElementById('art-image-file');
    if (fileEl) fileEl.value = '';
    document.getElementById('art-desc-input').value = '';
    document.getElementById('art-tags-input').value = 'Bridal, Traditional, Royal Jaal';
    const preview = document.getElementById('art-img-preview');
    if (preview) {
      preview.src = '';
      preview.style.display = 'none';
    }
    const multiPreview = document.getElementById('art-multi-preview');
    if (multiPreview) {
      multiPreview.innerHTML = '';
      multiPreview.style.display = 'none';
    }
    const btnText = document.getElementById('art-form-btn-text');
    if (btnText) btnText.textContent = 'Add Artwork';
    const formTitle = document.getElementById('art-form-title');
    if (formTitle) formTitle.textContent = 'Add New Mehndi Artwork';
  },

  editArtwork(id) {
    const art = (AppState.data.gallery || []).find(a => a.id === id);
    if (!art) return;

    this.pendingArtImages = [];
    document.getElementById('art-edit-id').value = art.id;
    document.getElementById('art-title-input').value = art.title || '';
    document.getElementById('art-category-input').value = art.category || 'bridal';
    document.getElementById('art-catlabel-input').value = art.categoryLabel || '';
    document.getElementById('art-image-url').value = art.image || '';
    document.getElementById('art-desc-input').value = art.description || '';
    document.getElementById('art-tags-input').value = (art.tags || []).join(', ');

    const preview = document.getElementById('art-img-preview');
    if (preview && art.image) {
      preview.src = art.image;
      preview.style.display = 'block';
    }
    const multiPreview = document.getElementById('art-multi-preview');
    if (multiPreview) multiPreview.style.display = 'none';

    const btnText = document.getElementById('art-form-btn-text');
    if (btnText) btnText.textContent = 'Update Artwork';
    const formTitle = document.getElementById('art-form-title');
    if (formTitle) formTitle.textContent = 'Edit Artwork: ' + (art.title || art.categoryLabel || 'Design');

    document.getElementById('art-form-container').scrollIntoView({ behavior: 'smooth' });
  },

  saveArtwork(e) {
    e.preventDefault();
    const editId = document.getElementById('art-edit-id').value;
    const title = document.getElementById('art-title-input').value.trim();
    const category = document.getElementById('art-category-input').value;
    const catLabel = document.getElementById('art-catlabel-input').value.trim() || this.getCategoryLabel(category);
    const manualUrl = document.getElementById('art-image-url').value.trim();
    const desc = document.getElementById('art-desc-input').value.trim();
    const tags = document.getElementById('art-tags-input').value.split(',').map(t => t.trim()).filter(Boolean);

    const current = DataService.load();
    // Hydrate from active memory gallery to preserve all uploaded artworks
    current.gallery = (typeof AppState !== 'undefined' && AppState.data && AppState.data.gallery && AppState.data.gallery.length)
      ? [...AppState.data.gallery]
      : (current.gallery || []);

    let artStatusMsg = "Artwork saved to Art Gallery! 🎨";
    if (editId) {
      // Update single existing artwork
      const index = current.gallery.findIndex(a => a.id === editId);
      if (index !== -1) {
        const image = (this.pendingArtImages && this.pendingArtImages[0]) || manualUrl || current.gallery[index].image;
        current.gallery[index] = {
          ...current.gallery[index],
          title: title || current.gallery[index].title || `${catLabel} Design`,
          category,
          categoryLabel: catLabel,
          image,
          description: desc, // Optional
          tags: tags.length ? tags : (current.gallery[index].tags || ["Mehndi"]),
          updatedAt: new Date().toISOString()
        };
        if (typeof window.saveFirestoreArtwork === 'function') {
          window.saveFirestoreArtwork(current.gallery[index]);
        } else {
          window._pendingFirestoreArtworks = window._pendingFirestoreArtworks || [];
          window._pendingFirestoreArtworks.push(current.gallery[index]);
        }
        artStatusMsg = "Artwork updated successfully! 🎨";
      }
    } else {
      // Add new artwork(s) - Supports bulk multiple images
      const imagesToAdd = (this.pendingArtImages && this.pendingArtImages.length > 0)
        ? this.pendingArtImages
        : [manualUrl || 'assets/images/bridal_hero.jpg'];

      const totalCount = imagesToAdd.length;

      imagesToAdd.forEach((imgUrl, idx) => {
        let artTitle = '';
        if (title) {
          artTitle = totalCount > 1 ? `${title} (${idx + 1})` : title;
        } else {
          artTitle = totalCount > 1 ? `${catLabel} Design #${idx + 1}` : `${catLabel} Design`;
        }

        const newArt = {
          id: `art-${Date.now()}-${idx}`,
          title: artTitle,
          category,
          categoryLabel: catLabel,
          image: imgUrl,
          description: desc, // Completely optional
          tags: tags.length ? tags : ["Handcrafted", "Mehndi", catLabel],
          createdAt: new Date().toISOString(),
          order: Date.now() + (totalCount - idx)
        };
        current.gallery.unshift(newArt);

        // Sync individual artwork to Firestore collection
        if (typeof window.saveFirestoreArtwork === 'function') {
          window.saveFirestoreArtwork(newArt);
        } else {
          window._pendingFirestoreArtworks = window._pendingFirestoreArtworks || [];
          window._pendingFirestoreArtworks.push(newArt);
        }
      });

      artStatusMsg = totalCount > 1
        ? `Successfully added ${totalCount} artworks to Gallery! 🎨`
        : "New Artwork added to Art Gallery! 🎨";
    }

    this.pendingArtImages = [];
    this.saveAndSync(current, artStatusMsg);
    this.renderAdminGalleryList();
    this.resetArtForm();
  },

  deleteArtwork(id) {
    const art = (typeof AppState !== 'undefined' && AppState.data && AppState.data.gallery ? AppState.data.gallery : []).find(a => a.id === id);
    const title = art ? (art.title || art.categoryLabel || 'this artwork') : 'this artwork';
    if (!confirm(`Are you sure you want to remove "${title}" from the gallery?`)) return;

    const current = DataService.load();
    const activeGallery = (typeof AppState !== 'undefined' && AppState.data && AppState.data.gallery && AppState.data.gallery.length)
      ? AppState.data.gallery
      : (current.gallery || []);

    current.gallery = activeGallery.filter(a => a.id !== id);
    if (typeof window.deleteFirestoreArtwork === 'function') {
      window.deleteFirestoreArtwork(id);
    }
    this.saveAndSync(current, "Artwork removed from portfolio");
    this.renderAdminGalleryList();
  },

  getCategoryLabel(cat) {
    const map = {
      bridal: "Bridal Couture",
      arabic: "Arabic & Gulf Flow",
      minimal: "Lotus Mandala & Minimal",
      feet: "Bridal Feet & Payal",
      festive: "Festive & Sangeet",
      customer: "Customer's Gallery",
      jewelry: "Finger & Jewelry Art"
    };
    return map[cat] || cat;
  },

  /* ==========================================================================
     TAB 4: SHOP ITEMS & SUPPLIES MANAGER (ADD, EDIT, REMOVE)
     ========================================================================== */
  renderAdminProductsList() {
    const list = document.getElementById('admin-products-list');
    if (!list) return;

    const esc = typeof escapeHtml === 'function' ? escapeHtml : (v => String(v ?? ''));
    const escAttr = typeof escapeAttr === 'function' ? escapeAttr : esc;
    const items = AppState.data.products || [];
    if (items.length === 0) {
      list.innerHTML = `<tr><td colspan="4" style="text-align:center; padding: 1.5rem; color: var(--theme-text-muted);">No items in shop. Add one above!</td></tr>`;
      return;
    }

    list.innerHTML = items.map(item => `
      <tr>
        <td style="width: 70px;">
          <img src="${escAttr(item.image)}" alt="${escAttr(item.name)}" style="width: 58px; height: 58px; border-radius: 8px; object-fit: cover; border: 1px solid var(--theme-border);" />
        </td>
        <td>
          <strong style="font-size: 0.95rem;">${esc(item.name)}</strong>
          <div style="font-size: 0.78rem; color: var(--theme-text-muted); margin-top: 0.2rem;">${esc(item.weight || 'Standard')} • ${esc(item.shelfLife || 'Fresh batch')}</div>
        </td>
        <td style="width: 110px;">
          <span class="badge ${item.inStock !== false ? 'badge-green' : 'badge-gold'}">${item.inStock !== false ? 'In Stock' : 'Out of Stock'}</span>
        </td>
        <td style="width: 140px; text-align: right;">
          <div style="display: flex; gap: 0.45rem; justify-content: flex-end;">
            <button class="btn btn-outline btn-sm" onclick="AdminPortal.editProduct('${escAttr(item.id)}')" title="Edit product details">✏️ Edit</button>
            <button class="btn btn-sm" style="background: #ba1a1a; color: white;" onclick="AdminPortal.deleteProduct('${escAttr(item.id)}')" title="Remove product">🗑️ Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  resetProductForm() {
    document.getElementById('prod-edit-id').value = '';
    document.getElementById('prod-name-input').value = '';
    const weightEl = document.getElementById('prod-weight-input');
    if (weightEl) weightEl.value = '';
    const shelfEl = document.getElementById('prod-shelf-input');
    if (shelfEl) shelfEl.value = '';
    document.getElementById('prod-category-input').value = 'cones';
    document.getElementById('prod-badge-input').value = 'Bestseller';
    document.getElementById('prod-stock-input').checked = true;
    document.getElementById('prod-image-url').value = '';
    document.getElementById('prod-image-file').value = '';
    document.getElementById('prod-desc-input').value = '';
    const preview = document.getElementById('prod-img-preview');
    if (preview) {
      preview.src = '';
      preview.style.display = 'none';
    }
    const btnText = document.getElementById('prod-form-btn-text');
    if (btnText) btnText.textContent = 'Add Product';
    const formTitle = document.getElementById('prod-form-title');
    if (formTitle) formTitle.textContent = 'Add New Product';
  },

  editProduct(id) {
    const prod = (AppState.data.products || []).find(p => p.id === id);
    if (!prod) return;

    document.getElementById('prod-edit-id').value = prod.id;
    document.getElementById('prod-name-input').value = prod.name;
    const weightEl = document.getElementById('prod-weight-input');
    if (weightEl) weightEl.value = prod.weight || '';
    const shelfEl = document.getElementById('prod-shelf-input');
    if (shelfEl) shelfEl.value = prod.shelfLife || '';
    document.getElementById('prod-category-input').value = prod.category || 'cones';
    document.getElementById('prod-badge-input').value = prod.badge || '';
    document.getElementById('prod-stock-input').checked = prod.inStock !== false;
    document.getElementById('prod-image-url').value = prod.image;
    document.getElementById('prod-desc-input').value = prod.description || '';

    const preview = document.getElementById('prod-img-preview');
    if (preview && prod.image) {
      preview.src = prod.image;
      preview.style.display = 'block';
    }

    const btnText = document.getElementById('prod-form-btn-text');
    if (btnText) btnText.textContent = 'Update Product';
    const formTitle = document.getElementById('prod-form-title');
    if (formTitle) formTitle.textContent = 'Edit Product: ' + prod.name;

    document.getElementById('prod-form-container').scrollIntoView({ behavior: 'smooth' });
  },

  saveProduct(e) {
    e.preventDefault();
    const editId = document.getElementById('prod-edit-id').value;
    const name = document.getElementById('prod-name-input').value.trim();
    const weightEl = document.getElementById('prod-weight-input');
    const weight = weightEl ? weightEl.value.trim() : 'Fresh Batch';
    const shelfEl = document.getElementById('prod-shelf-input');
    const shelfLife = shelfEl ? shelfEl.value.trim() : 'Natural';
    const category = document.getElementById('prod-category-input').value;
    const badge = document.getElementById('prod-badge-input').value.trim();
    const inStock = document.getElementById('prod-stock-input').checked;
    const image = document.getElementById('prod-image-url').value.trim() || 'assets/images/henna_cones.jpg';
    const desc = document.getElementById('prod-desc-input').value.trim();

    if (!name) {
      showToast("Please provide product name");
      return;
    }

    const current = DataService.load();
    current.products = current.products || [];

    let prodMsg = "Product saved! 🛍️";
    if (editId) {
      const index = current.products.findIndex(p => p.id === editId);
      if (index !== -1) {
        current.products[index] = {
          ...current.products[index],
          name, category, badge, inStock, image, description: desc, weight, shelfLife
        };
        prodMsg = "Product updated successfully! 🛍️";
      }
    } else {
      const newProd = {
        id: `prod-${Date.now()}`,
        name,
        category,
        badge: badge || "Pure Organic",
        inStock,
        image,
        description: desc,
        weight,
        shelfLife,
        rating: 5.0,
        reviewsCount: 1
      };
      current.products.unshift(newProd);
      prodMsg = "New Item added to Shop! 🛍️";
    }

    this.saveAndSync(current, prodMsg);
    this.renderAdminProductsList();
    this.resetProductForm();
  },

  deleteProduct(id) {
    const prod = (AppState.data.products || []).find(p => p.id === id);
    const name = prod ? prod.name : 'this product';
    if (!confirm(`Are you sure you want to remove "${name}" from your shop?`)) return;

    const current = DataService.load();
    current.products = (current.products || []).filter(p => p.id !== id);
    this.saveAndSync(current, "Product removed from shop");
    this.renderAdminProductsList();
  },

  /* ==========================================================================
     TAB 5: SERVICES MANAGER (ADD, EDIT, REMOVE)
     ========================================================================== */
  renderAdminServicesList() {
    const list = document.getElementById('admin-services-list');
    if (!list) return;

    const items = AppState.data.services || [];
    if (items.length === 0) {
      list.innerHTML = `<tr><td colspan="2" style="text-align:center; padding: 1.5rem; color: var(--theme-text-muted);">No service packages yet. Add one above!</td></tr>`;
      return;
    }

    list.innerHTML = items.map(s => `
      <tr>
        <td>
          <div style="font-weight: 700; color: var(--theme-text-main); font-size: 1rem;">${s.title}</div>
          <div style="font-size: 0.8rem; color: var(--theme-gold); font-weight: 600;">${s.subtitle || ''} • ⏱️ ${s.duration || 'Custom'}</div>
          <div style="font-size: 0.78rem; color: var(--theme-text-muted); margin-top: 0.2rem;">${(s.features || []).length} Inclusions</div>
        </td>
        <td style="width: 140px; text-align: right;">
          <div style="display: flex; gap: 0.45rem; justify-content: flex-end;">
            <button class="btn btn-outline btn-sm" onclick="AdminPortal.editService('${s.id}')" title="Edit service package">✏️ Edit</button>
            <button class="btn btn-sm" style="background: #ba1a1a; color: white;" onclick="AdminPortal.deleteService('${s.id}')" title="Remove service">🗑️ Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  editService(id) {
    const s = (AppState.data.services || []).find(item => item.id === id);
    if (!s) return;

    document.getElementById('srv-edit-id').value = s.id;
    document.getElementById('srv-title-input').value = s.title;
    const subEl = document.getElementById('srv-subtitle-input');
    if (subEl) subEl.value = s.subtitle || '';
    document.getElementById('srv-duration-input').value = s.duration || '';
    document.getElementById('srv-desc-input').value = s.description || '';
    document.getElementById('srv-features-input').value = (s.features || []).join('\n');

    const btnText = document.getElementById('srv-form-btn-text');
    if (btnText) btnText.textContent = 'Update Service';

    document.getElementById('srv-form-container').scrollIntoView({ behavior: 'smooth' });
  },

  resetServiceForm() {
    document.getElementById('srv-edit-id').value = '';
    document.getElementById('srv-title-input').value = '';
    const subEl = document.getElementById('srv-subtitle-input');
    if (subEl) subEl.value = '';
    document.getElementById('srv-duration-input').value = '';
    document.getElementById('srv-desc-input').value = '';
    document.getElementById('srv-features-input').value = '';

    const btnText = document.getElementById('srv-form-btn-text');
    if (btnText) btnText.textContent = 'Add Service';
  },

  saveService(e) {
    e.preventDefault();
    const editId = document.getElementById('srv-edit-id').value;
    const title = document.getElementById('srv-title-input').value.trim();
    const subEl = document.getElementById('srv-subtitle-input');
    const subtitle = subEl ? subEl.value.trim() : '';
    const duration = document.getElementById('srv-duration-input').value.trim() || 'Custom Duration';
    const description = document.getElementById('srv-desc-input').value.trim();
    const features = document.getElementById('srv-features-input').value.split('\n').map(f => f.trim()).filter(Boolean);

    if (!title) {
      showToast("Please provide Service Title");
      return;
    }

    const current = DataService.load();
    current.services = current.services || [];

    let srvMsg = "Service package saved! 💍";
    if (editId) {
      const idx = current.services.findIndex(s => s.id === editId);
      if (idx !== -1) {
        current.services[idx] = {
          ...current.services[idx],
          title, subtitle, duration, description, features
        };
        srvMsg = "Service package updated! 💍";
      }
    } else {
      current.services.push({
        id: `srv-${Date.now()}`,
        title,
        subtitle,
        duration,
        description,
        features: features.length ? features : ["Customized Mehndi Application", "Organic Cones Included"],
        category: "Bridal"
      });
      srvMsg = "New Service package added! 💍";
    }

    this.saveAndSync(current, srvMsg);
    this.renderAdminServicesList();
    this.resetServiceForm();
  },

  deleteService(id) {
    const s = (AppState.data.services || []).find(item => item.id === id);
    const title = s ? s.title : 'this service';
    if (!confirm(`Are you sure you want to remove "${title}"?`)) return;

    const current = DataService.load();
    current.services = (current.services || []).filter(s => s.id !== id);
    this.saveAndSync(current, "Service package removed");
    this.renderAdminServicesList();
  },

  /* ==========================================================================
     TAB 6: TEACH / ACADEMY COURSES MANAGER (ADD, EDIT, REMOVE)
     ========================================================================== */
  renderAdminCoursesList() {
    const list = document.getElementById('admin-courses-list');
    if (!list) return;

    const items = AppState.data.courses || [];
    if (items.length === 0) {
      list.innerHTML = `<tr><td colspan="3" style="text-align:center; padding: 1.5rem; color: var(--theme-text-muted);">No masterclasses added yet.</td></tr>`;
      return;
    }

    list.innerHTML = items.map(c => `
      <tr>
        <td style="width: 70px;">
          <img src="${c.image}" alt="${c.title}" style="width: 58px; height: 58px; border-radius: 8px; object-fit: cover; border: 1px solid var(--theme-border);" />
        </td>
        <td>
          <strong style="font-size: 0.95rem;">${c.title}</strong>
          <div style="font-size: 0.78rem; color: var(--theme-gold); font-weight: 600;">${c.mode || "Studio & Online"} ${c.badge ? "• " + c.badge : ""}</div>
        </td>
        <td style="width: 140px; text-align: right;">
          <div style="display: flex; gap: 0.45rem; justify-content: flex-end;">
            <button class="btn btn-outline btn-sm" onclick="AdminPortal.editCourse('${c.id}')">✏️ Edit</button>
            <button class="btn btn-sm" style="background: #ba1a1a; color: white;" onclick="AdminPortal.deleteCourse('${c.id}')">🗑️ Delete</button>
          </div>
        </td>
      </tr>
    `).join('');
  },

  editCourse(id) {
    const course = (AppState.data.courses || []).find(c => c.id === id);
    if (!course) return;

    document.getElementById('course-edit-id').value = course.id;
    document.getElementById('course-title-input').value = course.title;
    const feeEl = document.getElementById('course-fee-input');
    if (feeEl) feeEl.value = course.nextBatch || '';
    document.getElementById('course-duration-input').value = course.duration;
    document.getElementById('course-mode-input').value = course.mode || 'Studio & Online';
    document.getElementById('course-image-url').value = course.image;
    document.getElementById('course-desc-input').value = course.description || '';
    document.getElementById('course-syllabus-input').value = (course.curriculum || []).join('\n');

    const preview = document.getElementById('course-img-preview');
    if (preview && course.image) {
      preview.src = course.image;
      preview.style.display = 'block';
    }

    const btnText = document.getElementById('course-form-btn-text');
    if (btnText) btnText.textContent = 'Update Course';

    document.getElementById('course-form-container').scrollIntoView({ behavior: 'smooth' });
  },

  resetCourseForm() {
    document.getElementById('course-edit-id').value = '';
    document.getElementById('course-title-input').value = '';
    const feeEl = document.getElementById('course-fee-input');
    if (feeEl) feeEl.value = '';
    document.getElementById('course-duration-input').value = '4 Weeks';
    document.getElementById('course-mode-input').value = 'Studio & Online';
    document.getElementById('course-image-url').value = '';
    document.getElementById('course-image-file').value = '';
    document.getElementById('course-desc-input').value = '';
    document.getElementById('course-syllabus-input').value = '';
    const preview = document.getElementById('course-img-preview');
    if (preview) {
      preview.src = '';
      preview.style.display = 'none';
    }
    const btnText = document.getElementById('course-form-btn-text');
    if (btnText) btnText.textContent = 'Add Course';
  },

  saveCourse(e) {
    e.preventDefault();
    const editId = document.getElementById('course-edit-id').value;
    const title = document.getElementById('course-title-input').value.trim();
    const feeEl = document.getElementById('course-fee-input');
    const nextBatch = feeEl ? feeEl.value.trim() : 'Starts 15th of Next Month';
    const duration = document.getElementById('course-duration-input').value.trim() || '4 Weeks';
    const mode = document.getElementById('course-mode-input').value.trim() || 'Studio & Online';
    const image = document.getElementById('course-image-url').value.trim() || 'assets/images/teach_mehndi.jpg';
    const desc = document.getElementById('course-desc-input').value.trim();
    const curriculum = document.getElementById('course-syllabus-input').value.split('\n').map(s => s.trim()).filter(Boolean);

    if (!title) {
      showToast("Please provide course title");
      return;
    }

    const current = DataService.load();
    current.courses = current.courses || [];

    let courseMsg = "Course masterclass saved! 🎓";
    if (editId) {
      const index = current.courses.findIndex(c => c.id === editId);
      if (index !== -1) {
        current.courses[index] = {
          ...current.courses[index],
          title, duration, mode, image, description: desc, nextBatch, curriculum
        };
        courseMsg = "Course masterclass updated! 🎓";
      }
    } else {
      const newCourse = {
        id: `course-${Date.now()}`,
        title,
        level: "All Levels",
        duration,
        badge: "Hands-on Workshop",
        mode,
        nextBatch,
        seats: "Limited seats per batch",
        image,
        description: desc,
        curriculum: curriculum.length ? curriculum : ["Cone control & pressure ergonomics", "Bridal motifs breakdown"],
        includes: ["Complete Practice Kit", "Worksheets", "Certificate of Completion"]
      };
      current.courses.push(newCourse);
      courseMsg = "New Masterclass added! 🎓";
    }

    this.saveAndSync(current, courseMsg);
    this.renderAdminCoursesList();
    this.resetCourseForm();
  },

  deleteCourse(id) {
    const c = (AppState.data.courses || []).find(item => item.id === id);
    const title = c ? c.title : 'this course';
    if (!confirm(`Are you sure you want to remove "${title}"?`)) return;

    const current = DataService.load();
    current.courses = (current.courses || []).filter(c => c.id !== id);
    this.saveAndSync(current, "Course removed");
    this.renderAdminCoursesList();
  },

  /* ==========================================================================
     TAB 7: CUSTOMER REVIEWS MANAGER
     ========================================================================== */
  renderAdminReviewsList() {
    const list = document.getElementById('admin-reviews-list');
    if (!list) return;

    const esc = typeof escapeHtml === 'function' ? escapeHtml : (v => String(v ?? ''));
    const escAttr = typeof escapeAttr === 'function' ? escapeAttr : esc;
    const items = AppState.data.reviews || [];
    list.innerHTML = items.map(r => `
      <tr>
        <td>
          <div style="display: flex; gap: 0.5rem; align-items: center;">
            <strong style="color: var(--theme-primary);">${esc(r.name)}</strong>
            <span style="font-size: 0.75rem; color: var(--theme-gold);">★ ${esc(r.rating || 5)}</span>
            <span style="font-size: 0.75rem; color: var(--theme-text-muted);">(${esc(r.role)} • ${esc(r.city)})</span>
          </div>
          <p style="font-size: 0.85rem; color: var(--theme-text-muted); margin-top: 0.25rem;">"${esc(r.comment)}"</p>
        </td>
        <td style="width: 90px; text-align: right;">
          <button class="btn btn-sm" style="background: #ba1a1a; color: white;" onclick="AdminPortal.deleteReview('${escAttr(r.id)}')">Delete</button>
        </td>
      </tr>
    `).join('');
  },

  deleteReview(id) {
    if (!confirm("Delete this client review?")) return;
    const current = DataService.load();
    current.reviews = (current.reviews || []).filter(r => r.id !== id);
    this.saveAndSync(current, "Review deleted");
    this.renderAdminReviewsList();
  },

  /* ==========================================================================
     TAB 8: BACKUP, EXPORT & RESTORE
     ========================================================================== */
  exportBackup() {
    const data = DataService.load();
    const str = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(data, null, 2));
    const dl = document.createElement('a');
    dl.setAttribute("href", str);
    dl.setAttribute("download", `Sakshi_Mehndi_Data_Backup_${new Date().toISOString().slice(0, 10)}.json`);
    document.body.appendChild(dl);
    dl.click();
    dl.remove();
    showToast("Complete Website Backup Downloaded! 💾");
  },

  importBackup(e) {
    const file = e.target.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        if (parsed && typeof parsed === 'object') {
          DataService.save(parsed);
          AppState.data = DataService.load();
          if (typeof renderAllSections === 'function') {
            renderAllSections();
          }
          this.showDashboard();
          showToast("Backup restored successfully! All pages updated live! ✨");
        } else {
          showToast("Invalid backup file format");
        }
      } catch (err) {
        showToast("Error reading backup JSON file");
      }
    };
    reader.readAsText(file);
  },

  copyDataAsJson() {
    const data = DataService.load();
    const jsonStr = JSON.stringify(data, null, 2);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(jsonStr).then(() => {
        showToast("Full Site Data copied to clipboard as JSON! 📋");
      }).catch(() => {
        this.fallbackCopyText(jsonStr);
      });
    } else {
      this.fallbackCopyText(jsonStr);
    }
  },

  fallbackCopyText(text) {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      showToast("Full Site Data copied to clipboard as JSON! 📋");
    } catch (err) {
      prompt("Copy your Site JSON manually:", text);
    }
    document.body.removeChild(textarea);
  },

  resetDefaults() {
    if (!confirm("Reset website to default content? All custom edits will be restored to initial state.")) return;
    DataService.reset();
    AppState.data = DataService.load();
    if (typeof renderAllSections === 'function') {
      renderAllSections();
    }
    this.showDashboard();
    showToast("Website reset to initial default state! ✨");
  },

  // Aliases for template buttons
  exportData() { this.exportBackup(); },
  importData(e) { this.importBackup(e); },
  resetAllDefaults() { this.resetDefaults(); }
};

// Initialize Admin Portal on DOM load
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => AdminPortal.init());
} else {
  AdminPortal.init();
}
