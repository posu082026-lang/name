// 名字打码 v2 —— SillyTavern 扩展
// 在输入框上方加一个「名字打码」按钮：自己填要藏的人名，正文和消息头里所有出现的人名
// 都会被模糊/强模糊/色块挡住。只改页面显示，不改聊天记录。

import { extension_settings, getContext } from "../../../extensions.js";
import { saveSettingsDebounced } from "../../../../script.js";

const MODULE = 'name_blur';
const DEFAULTS = { enabled: false, mode: 'blur', strength: 6, names: [] };
let _applying = false;
let _timer = null;

function getSettings() {
    if (!extension_settings[MODULE]) extension_settings[MODULE] = {};
    const s = extension_settings[MODULE];
    for (const k of Object.keys(DEFAULTS)) if (s[k] === undefined) s[k] = JSON.parse(JSON.stringify(DEFAULTS[k]));
    if (!Array.isArray(s.names)) s.names = [];
    return s;
}
function save() { apply(); saveSettingsDebounced(); }

/* ---------------- 显示层：样式同步 ---------------- */
function apply() {
    const s = getSettings();
    const b = document.body;
    if (!b) return;
    b.classList.toggle('nb-on', !!s.enabled);
    b.classList.toggle('nb-mode-blur', s.mode === 'blur');
    b.classList.toggle('nb-mode-strong', s.mode === 'strong');
    b.classList.toggle('nb-mode-block', s.mode === 'block');
    document.documentElement.style.setProperty('--nb-strength', `${Number(s.strength) || 6}px`);
    syncUI();
}

/* ---------------- 正文人名包裹 ---------------- */
function escRe(str) { return String(str).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }
function buildRe() {
    const names = getSettings().names.filter(n => n && n.trim()).map(n => n.trim());
    if (!names.length) return null;
    names.sort((a, b) => b.length - a.length);
    return new RegExp(names.map(escRe).join('|'), 'g');
}

function maskTextNode(node, re) {
    const txt = node.nodeValue;
    if (!txt || !txt.trim()) return;
    re.lastIndex = 0;
    let m, last = 0, frag = null;
    while ((m = re.exec(txt))) {
        if (!m[0]) { re.lastIndex++; continue; }
        if (!frag) frag = document.createDocumentFragment();
        if (m.index > last) frag.appendChild(document.createTextNode(txt.slice(last, m.index)));
        const sp = document.createElement('span');
        sp.className = 'nb-mask';
        sp.textContent = m[0];
        frag.appendChild(sp);
        last = m.index + m[0].length;
    }
    if (frag) {
        if (last < txt.length) frag.appendChild(document.createTextNode(txt.slice(last)));
        node.replaceWith(frag);
    }
}

function unwrapAll() {
    const all = document.querySelectorAll('.nb-mask');
    if (!all.length) return false;
    all.forEach(sp => {
        const t = document.createTextNode(sp.textContent || '');
        const p = sp.parentNode;
        sp.replaceWith(t);
        if (p && p.normalize) p.normalize();
    });
    return true;
}

function applyMasks() {
    if (_applying) return;
    _applying = true;
    try {
        const re = buildRe();
        if (!re) { unwrapAll(); return; }
        // 只处理聊天楼里的正文
        document.querySelectorAll('#chat .mes_text').forEach(root => {
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
                acceptNode(n) {
                    if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
                    const p = n.parentElement;
                    if (!p) return NodeFilter.FILTER_REJECT;
                    if (p.closest('.nb-mask, code, pre, script, style, textarea, button')) return NodeFilter.FILTER_REJECT;
                    return NodeFilter.FILTER_ACCEPT;
                }
            });
            const nodes = [];
            let n;
            while ((n = walker.nextNode())) nodes.push(n);
            nodes.forEach(t => maskTextNode(t, re));
        });
    } finally {
        _applying = false;
    }
}

function scheduleMasks() {
    if (_timer) clearTimeout(_timer);
    _timer = setTimeout(() => { _timer = null; applyMasks(); }, 160);
}

function startObserver() {
    const chat = document.getElementById('chat');
    if (!chat || chat._nbObs) return;
    const obs = new MutationObserver(muts => {
        if (_applying) return;
        for (const m of muts) {
            if (m.type === 'childList' || m.type === 'characterData') { scheduleMasks(); return; }
        }
    });
    obs.observe(chat, { childList: true, subtree: true, characterData: true });
    chat._nbObs = obs;
}

/* ---------------- UI ---------------- */
function namesCountText() {
    const n = getSettings().names.length;
    return n ? `${n} 个名字` : '未设置名字';
}

function syncUI() {
    const s = getSettings();
    const open = document.getElementById('nb-open');
    if (open) {
        open.classList.toggle('nb-active', !!s.enabled);
        const lb = open.querySelector('.nb-open-label');
        if (lb) lb.textContent = s.enabled ? '名字打码 · 开' : '名字打码';
        const cnt = document.querySelector('#nb-bar .nb-count');
        if (cnt) cnt.textContent = namesCountText();
    }
    const sw = document.getElementById('nb-switch');
    if (sw) sw.classList.toggle('on', !!s.enabled);
    document.querySelectorAll('.nb-mode').forEach(b => b.classList.toggle('sel', b.dataset.mode === s.mode));
    const rg = document.getElementById('nb-strength');
    if (rg) rg.value = s.strength;
    const rv = document.getElementById('nb-strength-val');
    if (rv) rv.textContent = s.strength + 'px';
    renderChips();
    renderQuick();
}

function renderChips() {
    const box = document.getElementById('nb-chips');
    if (!box) return;
    const names = getSettings().names;
    if (!names.length) { box.innerHTML = '<div class="nb-empty">还没添加名字，在下面输入一个名字点「添加」。</div>'; return; }
    box.innerHTML = '';
    names.forEach((nm, i) => {
        const c = document.createElement('span');
        c.className = 'nb-chip';
        const t = document.createElement('span'); t.textContent = nm;
        const x = document.createElement('span'); x.className = 'nb-x'; x.textContent = '×';
        x.addEventListener('click', () => { const s = getSettings(); s.names.splice(i, 1); save(); unwrapAll(); applyMasks(); });
        c.appendChild(t); c.appendChild(x); box.appendChild(c);
    });
}

function renderQuick() {
    const box = document.getElementById('nb-quick');
    if (!box) return;
    let ctx = {};
    try { ctx = getContext() || {}; } catch (e) { /* ignore */ }
    const quick = [];
    const charName = ctx.name2 || (ctx.characters && ctx.characters[ctx.characterId] && ctx.characters[ctx.characterId].name);
    const userName = ctx.name1;
    if (charName) quick.push(['＋ 当前角色名：' + charName, charName]);
    if (userName && userName !== charName) quick.push(['＋ 我的名字：' + userName, userName]);
    box.innerHTML = '';
    quick.forEach(([label, val]) => {
        const b = document.createElement('button');
        b.className = 'nb-btn'; b.textContent = label;
        b.addEventListener('click', () => addNames([val]));
        box.appendChild(b);
    });
    if (!quick.length) box.innerHTML = '';
}

function addNames(list) {
    const s = getSettings();
    let changed = false;
    list.forEach(n => {
        n = String(n || '').trim();
        if (n && !s.names.includes(n)) { s.names.push(n); changed = true; }
    });
    if (!changed) return;
    save();
    unwrapAll();
    applyMasks();
}

function buildUI() {
    // 输入框上方小条
    if (!document.getElementById('nb-bar')) {
        const bar = document.createElement('div');
        bar.id = 'nb-bar';
        bar.innerHTML = `<button id="nb-open" type="button"><span class="nb-dot"></span><span class="nb-open-label">名字打码</span></button><span class="nb-count"></span>`;
        const sf = document.getElementById('send_form');
        if (sf && sf.parentElement) sf.parentElement.insertBefore(bar, sf);
        else { bar.style.cssText = 'position:fixed;left:0;right:0;bottom:64px;z-index:3000'; document.body.appendChild(bar); }
        bar.querySelector('#nb-open').addEventListener('click', () => togglePanel(true));
    }

    // 遮罩 + 面板
    if (!document.getElementById('nb-panel')) {
        const bg = document.createElement('div'); bg.id = 'nb-mask-bg';
        bg.addEventListener('click', () => togglePanel(false));
        document.body.appendChild(bg);

        const panel = document.createElement('div');
        panel.id = 'nb-panel';
        panel.innerHTML = `
          <div class="nb-p-head"><span>名字打码</span><span class="nb-p-close">×</span></div>
          <div class="nb-p-toggle"><span>总开关（截图前打开）</span><div class="nb-switch" id="nb-switch"></div></div>

          <div class="nb-p-sec">要模糊的名字（可以加很多个）</div>
          <div class="nb-add-row">
            <input id="nb-input" type="text" placeholder="输入名字，多个用顿号/逗号隔开" autocomplete="off">
            <button class="nb-btn nb-primary" id="nb-add" type="button">添加</button>
          </div>
          <div class="nb-quick" id="nb-quick"></div>
          <div class="nb-chips" id="nb-chips"></div>

          <div class="nb-p-sec">打码方式</div>
          <div class="nb-modes">
            <button class="nb-mode" data-mode="blur" type="button">高斯模糊</button>
            <button class="nb-mode" data-mode="strong" type="button">强模糊</button>
            <button class="nb-mode" data-mode="block" type="button">色块遮挡</button>
          </div>
          <div class="nb-slider-row"><span style="font-size:12px;opacity:.7">模糊程度</span><input id="nb-strength" type="range" min="2" max="20" step="1"><span id="nb-strength-val" style="font-size:12px;width:36px;text-align:right"></span></div>
          <div class="nb-p-hint">开启后：聊天正文里所有出现的人名 + 每条消息上方的角色名/用户名都会被打码；头像、对话内容（除名字外）保持不变。设置会记住，只改显示不改聊天记录。</div>
        `;
        document.body.appendChild(panel);

        panel.querySelector('.nb-p-close').addEventListener('click', () => togglePanel(false));
        panel.querySelector('#nb-switch').addEventListener('click', () => { const st = getSettings(); st.enabled = !st.enabled; save(); });
        panel.querySelector('#nb-add').addEventListener('click', () => {
            const inp = document.getElementById('nb-input');
            const parts = (inp.value || '').split(/[,，、\n;；]+/).map(x => x.trim()).filter(Boolean);
            addNames(parts); inp.value = '';
        });
        document.getElementById('nb-input').addEventListener('keydown', e => {
            if (e.key === 'Enter') { e.preventDefault(); document.getElementById('nb-add').click(); }
        });
        panel.querySelectorAll('.nb-mode').forEach(b => b.addEventListener('click', () => { getSettings().mode = b.dataset.mode; save(); }));
        panel.querySelector('#nb-strength').addEventListener('input', e => {
            getSettings().strength = Number(e.target.value) || 6; save();
        });
    }
    syncUI();
}

function togglePanel(open) {
    const p = document.getElementById('nb-panel'), bg = document.getElementById('nb-mask-bg');
    if (!p) return;
    p.classList.toggle('open', !!open);
    if (bg) bg.classList.toggle('open', !!open);
    if (open) syncUI();
}

function hotkey() {
    document.addEventListener('keydown', e => {
        if (e.altKey && !e.ctrlKey && !e.metaKey && (e.key === 'b' || e.key === 'B')) {
            e.preventDefault();
            const s = getSettings(); s.enabled = !s.enabled; save();
        }
    });
}

jQuery(async () => {
    getSettings();
    buildUI();
    apply();
    startObserver();
    hotkey();
    // 酒馆切聊天/延迟渲染后再跑一次
    setTimeout(() => { buildUI(); apply(); startObserver(); applyMasks(); }, 1500);
    if (window.eventSource) {
        try {
            window.eventSource.on('chat_id_changed', () => setTimeout(() => { startObserver(); applyMasks(); }, 400));
            window.eventSource.on('message_swiped', () => scheduleMasks());
        } catch (e) { /* ignore */ }
    }
    console.log('[名字打码 v2] loaded');
});