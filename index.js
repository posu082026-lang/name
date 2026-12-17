// 名字一键模糊 —— SillyTavern 扩展
// 截图前一键把聊天里的角色名 / 用户名模糊掉（高斯模糊，不是丑格子）。

import { extension_settings } from "../../../extensions.js";
import { saveSettingsDebounced } from "../../../../script.js";

const MODULE = 'name_blur';
const DEFAULTS = { enabled: false, names: true, avatars: false, images: false, strength: 7 };

function getSettings() {
    if (!extension_settings[MODULE]) extension_settings[MODULE] = {};
    const s = extension_settings[MODULE];
    for (const k of Object.keys(DEFAULTS)) if (s[k] === undefined) s[k] = DEFAULTS[k];
    return s;
}

function apply() {
    const s = getSettings();
    const b = document.body;
    if (!b) return;
    b.classList.toggle('nb-on', !!s.enabled);
    b.classList.toggle('nb-names', !!s.names);
    b.classList.toggle('nb-avatars', !!s.avatars);
    b.classList.toggle('nb-images', !!s.images);
    document.documentElement.style.setProperty('--nb-blur', `${Number(s.strength) || 7}px`);
    const btn = document.getElementById('nb-toggle-btn');
    if (btn) {
        btn.classList.toggle('nb-active', !!s.enabled);
        btn.title = s.enabled ? '名字已模糊，点击恢复（Alt+B）' : '点击一键模糊名字（Alt+B）';
        const label = btn.querySelector('.nb-label');
        if (label) label.textContent = s.enabled ? '已打码' : '名字打码';
    }
    const set = (id, prop) => { const el = document.getElementById(id); if (el) { if (el.type === 'checkbox') el.checked = !!s[prop]; else el.value = s[prop]; } };
    set('nb_set_enabled', 'enabled'); set('nb_set_names', 'names'); set('nb_set_avatars', 'avatars'); set('nb_set_images', 'images'); set('nb_set_strength', 'strength');
    const rv = document.getElementById('nb_set_strength_val');
    if (rv) rv.textContent = s.strength + 'px';
}

function save() { apply(); saveSettingsDebounced(); }
function toggle() { const s = getSettings(); s.enabled = !s.enabled; save(); }

function addTopButton() {
    if (document.getElementById('nb-toggle-btn')) return;
    const btn = document.createElement('div');
    btn.id = 'nb-toggle-btn';
    btn.innerHTML = '<span class="nb-dot"></span><span class="nb-label">名字打码</span>';
    btn.addEventListener('click', toggle);
    const host = document.getElementById('top-settings-holder') || document.getElementById('top-bar');
    if (host) host.appendChild(btn);
    else {
        btn.style.cssText = 'position:fixed;top:8px;right:8px;z-index:4000;background:rgba(0,0,0,.55)';
        document.body.appendChild(btn);
    }
}

function addSettingsPanel() {
    const host = document.getElementById('extensions_settings') || document.getElementById('extensions_settings2');
    if (!host || document.getElementById('nb_settings_block')) return;
    const block = document.createElement('div');
    block.id = 'nb_settings_block';
    block.className = 'inline-drawer';
    block.innerHTML = `
      <div class="inline-drawer-toggle inline-drawer-header">
        <b>名字一键模糊（防截图露名）</b>
        <div class="inline-drawer-icon fa-solid fa-circle-chevron-down down"></div>
      </div>
      <div class="inline-drawer-content">
        <div class="nb-settings-row"><label for="nb_set_enabled">开启打码（截图前打开）</label><input type="checkbox" id="nb_set_enabled"></div>
        <div class="nb-settings-row"><label for="nb_set_names">模糊角色名 / 用户名</label><input type="checkbox" id="nb_set_names"></div>
        <div class="nb-settings-row"><label for="nb_set_avatars">顺便模糊头像</label><input type="checkbox" id="nb_set_avatars"></div>
        <div class="nb-settings-row"><label for="nb_set_images">顺便模糊聊天图片</label><input type="checkbox" id="nb_set_images"></div>
        <div class="nb-settings-row"><label for="nb_set_strength">模糊程度</label>
          <div class="nb-range-row"><input type="range" id="nb_set_strength" min="3" max="24" step="1"><span id="nb_set_strength_val">7px</span></div>
        </div>
        <div class="nb-hint">聊天里每条消息上方的名字会变成高斯模糊，头像和正文保留。顶栏按钮变红即生效，Alt+B 也可切换。</div>
      </div>`;
    host.appendChild(block);
    const $ = id => document.getElementById(id);
    $('nb_set_enabled').addEventListener('change', e => { getSettings().enabled = e.target.checked; save(); });
    $('nb_set_names').addEventListener('change', e => { getSettings().names = e.target.checked; save(); });
    $('nb_set_avatars').addEventListener('change', e => { getSettings().avatars = e.target.checked; save(); });
    $('nb_set_images').addEventListener('change', e => { getSettings().images = e.target.checked; save(); });
    $('nb_set_strength').addEventListener('input', e => { getSettings().strength = Number(e.target.value) || 7; $('nb_set_strength_val').textContent = getSettings().strength + 'px'; save(); });
    const header = block.querySelector('.inline-drawer-toggle'), content = block.querySelector('.inline-drawer-content');
    if (content) content.style.display = 'none';
    header.addEventListener('click', () => {
        const open = content.style.display === 'none';
        content.style.display = open ? '' : 'none';
        const ic = header.querySelector('.inline-drawer-icon'); if (ic) ic.classList.toggle('down', !open);
    });
    apply();
}

function bindHotkey() {
    document.addEventListener('keydown', e => {
        if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'b' || e.key === 'B')) { e.preventDefault(); toggle(); }
    });
}

jQuery(async () => {
    getSettings();
    addTopButton(); addSettingsPanel(); apply(); bindHotkey();
    setTimeout(() => { addTopButton(); addSettingsPanel(); apply(); }, 1200);
    console.log('[名字打码] loaded');
});
