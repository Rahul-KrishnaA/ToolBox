/* SynthID / AI Tag Cleaner: runs inside #view-synthid */
(() => {
    const root = document.getElementById('view-synthid');
    const $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
    const on = () => !root.hidden;

    const FORMATS = {
        png: { mime: 'image/png', ext: '.png', q: undefined },
        jpeg: { mime: 'image/jpeg', ext: '.jpg', q: .92 },
        webp: { mime: 'image/webp', ext: '.webp', q: .92 }
    };
    const DEF = { format: 'jpeg', noise: 2, gridShift: true, preset: 'balanced', suffix: '-clean' };
    let S = loadSettings('toolbox_synthid', DEF);
    const items = []; let uid = 0, resultUrl = null;

    /* ---------- settings ---------- */
    function sync() {
        $('#format').value = S.format;
        $('#noise').value = S.noise;
        $('#noiseVal').textContent = `±${S.noise}`;
        $('#gridShift').checked = S.gridShift;
        $('#suffix').value = S.suffix;
        $$('#preset button').forEach(b => b.classList.toggle('on', b.dataset.v === S.preset));
    }
    function changed() { saveSettings('toolbox_synthid', S); sync(); clearResult(); }

    $('#format').onchange = e => { S.format = e.target.value; changed(); };
    $('#noise').oninput = e => { S.noise = +e.target.value; S.preset = 'custom'; $('#noiseVal').textContent = `±${S.noise}`; saveSettings('toolbox_synthid', S); sync(); clearResult(); };
    $('#gridShift').onchange = e => { S.gridShift = e.target.checked; S.preset = 'custom'; changed(); };
    $('#suffix').oninput = e => { S.suffix = e.target.value; saveSettings('toolbox_synthid', S); clearResult(); };

    $$('#preset button').forEach(b => b.onclick = () => {
        const v = b.dataset.v;
        S.preset = v;
        if (v === 'light') { S.noise = 1; S.gridShift = false; S.format = 'png'; }
        if (v === 'balanced') { S.noise = 2; S.gridShift = true; S.format = 'jpeg'; }
        if (v === 'strong') { S.noise = 4; S.gridShift = true; S.format = 'jpeg'; }
        changed();
    });

    /* ---------- intake ---------- */
    const drop = $('#drop'), fileIn = $('#file');
    drop.onclick = () => fileIn.click();
    drop.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fileIn.click(); } };
    fileIn.onchange = () => { addFiles(fileIn.files); fileIn.value = ''; };
    const isFileDrag = e => [...(e.dataTransfer?.types || [])].includes('Files');
    ['dragenter', 'dragover'].forEach(ev => window.addEventListener(ev, e => { if (on() && isFileDrag(e)) { e.preventDefault(); drop.classList.add('over'); } }));
    window.addEventListener('dragleave', e => { if (!e.relatedTarget) drop.classList.remove('over'); });
    window.addEventListener('drop', e => { if (!on() || !isFileDrag(e)) return; e.preventDefault(); drop.classList.remove('over'); addFiles(e.dataTransfer.files); });
    document.addEventListener('paste', e => { if (!on()) return; const f = [...(e.clipboardData?.files || [])]; if (f.length) { addFiles(f); toast('Pasted ' + f.length + ' image' + (f.length > 1 ? 's' : '')); } });

    function thumb(it) {
        const k = Math.min(1, 360 / Math.max(it.w, it.h)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(it.w * k)); c.height = Math.max(1, Math.round(it.h * k));
        c.getContext('2d').drawImage(it.bmp, 0, 0, c.width, c.height);
        it.thumb = c.toDataURL('image/jpeg', .8);
    }

    async function addFiles(list) {
        const files = [...list].filter(f => f.type.startsWith('image/') || /\.(jpe?g|png|webp|gif|bmp|avif)$/i.test(f.name));
        if (!files.length) { toast('No images found'); return; }
        let bad = 0;
        for (const f of files) {
            try {
                const bmp = await createImageBitmap(f, { imageOrientation: 'from-image' });
                const it = { id: ++uid, name: f.name || ('pasted-' + uid + '.png'), size: f.size, bmp, w: bmp.width, h: bmp.height };
                thumb(it); items.push(it);
            } catch (e) { bad++; }
        }
        if (bad) toast(`${bad} file${bad > 1 ? 's' : ''} couldn't be read`);
        clearResult(); drawGrid();
    }

    /* ---------- grid ---------- */
    const G = $('#grid');
    function drawGrid() {
        $('#itemsWrap').hidden = !items.length;
        $('#convert').disabled = !items.length;
        drop.style.padding = items.length ? '14px' : '';
        $('#winTitle').textContent = items.length ? `Images (${items.length})` : 'Images';
        $('#stat').textContent = items.length ? `${items.length} image${items.length > 1 ? 's' : ''} queued` : '';
        $('#convert').textContent = items.length < 2 ? 'Re-encode Image' : `Re-encode ${items.length} Images (.zip)`;
        G.innerHTML = items.map((it, i) => `<div class="pg" data-id="${it.id}">
    <div class="stage"><img src="${it.thumb}" alt="">
      <span class="num">${i + 1}</span><span class="dim">${it.w}×${it.h}</span></div>
    <div class="nm" title="${esc(it.name)}">${esc(it.name)}</div>
    <div class="acts"><button data-a="rm" title="Remove">✕ Remove</button></div>
  </div>`).join('') + `<div class="add" data-add><span>+</span>Add images</div>`;
    }

    G.addEventListener('click', e => {
        if (e.target.closest('[data-add]')) { fileIn.click(); return; }
        const b = e.target.closest('[data-a="rm"]'); if (!b) return;
        const i = items.findIndex(x => x.id == b.closest('.pg').dataset.id); if (i < 0) return;
        items[i].bmp.close?.(); items.splice(i, 1);
        clearResult(); drawGrid();
    });
    $('#clear').onclick = () => { items.forEach(it => it.bmp.close?.()); items.length = 0; clearResult(); drawGrid(); };

    /* ---------- clean pipeline ---------- */
    async function cleanImage(it) {
        const w = it.w, h = it.h;
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true });

        // Step 1: Redraw onto fresh canvas (strips EXIF, XMP, PNG chunks, C2PA)
        if (S.gridShift) {
            const tmp = document.createElement('canvas');
            tmp.width = Math.max(1, Math.round(w * 0.985));
            tmp.height = Math.max(1, Math.round(h * 0.985));
            const tx = tmp.getContext('2d');
            tx.imageSmoothingEnabled = true; tx.imageSmoothingQuality = 'high';
            tx.drawImage(it.bmp, 0, 0, tmp.width, tmp.height);
            x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high';
            x.drawImage(tmp, 0, 0, w, h);
        } else {
            x.drawImage(it.bmp, 0, 0, w, h);
        }

        // Step 2: Imperceptible RGB noise to disrupt high-frequency watermarks
        const n = +S.noise;
        if (n > 0) {
            const imgData = x.getImageData(0, 0, w, h);
            const d = imgData.data, span = n * 2 + 1;
            for (let i = 0; i < d.length; i += 4) {
                d[i] = Math.min(255, Math.max(0, d[i] + Math.floor(Math.random() * span) - n));
                d[i + 1] = Math.min(255, Math.max(0, d[i + 1] + Math.floor(Math.random() * span) - n));
                d[i + 2] = Math.min(255, Math.max(0, d[i + 2] + Math.floor(Math.random() * span) - n));
            }
            x.putImageData(imgData, 0, 0);
        }

        const fmtCfg = FORMATS[S.format] || FORMATS.jpeg;
        return await new Promise(r => c.toBlob(r, fmtCfg.mime, fmtCfg.q));
    }

    function clearResult() { if (resultUrl) { URL.revokeObjectURL(resultUrl); resultUrl = null; } $('#result').hidden = true; }
    function progress(done, total) {
        const R = $('#result'); R.hidden = false;
        R.innerHTML = `<div class="info"><b>Re-encoding images…</b><span class="mono">Image ${done} of ${total}</span><div class="progress"><i style="width:${Math.max(6, done / total * 100)}%"></i></div></div>`;
    }

    $('#convert').onclick = async () => {
        if (!items.length) return;
        const btn = $('#convert'); btn.disabled = true;
        const fmtCfg = FORMATS[S.format] || FORMATS.jpeg;
        const suf = (S.suffix ?? '-clean');
        try {
            let blob, name, summary;
            if (items.length === 1) {
                progress(1, 1);
                blob = await cleanImage(items[0]);
                name = items[0].name.replace(/\.[^.]+$/, '') + suf + fmtCfg.ext;
                summary = `Metadata wiped · Noise ±${S.noise} · ${fmt(blob.size)}`;
            } else {
                const rawNames = items.map(it => it.name.replace(/\.[^.]+$/, '') + suf + fmtCfg.ext);
                const names = uniqueNames(rawNames), entries = [];
                for (let i = 0; i < items.length; i++) {
                    progress(i + 1, items.length);
                    entries.push({ name: names[i], blob: await cleanImage(items[i]) });
                }
                blob = await makeZip(entries);
                name = `cleaned-images.zip`;
                summary = `${entries.length} clean images in a .zip · ${fmt(blob.size)}`;
            }
            resultUrl = URL.createObjectURL(blob);
            const R = $('#result'); R.hidden = false;
            R.innerHTML = `<svg viewBox="0 0 64 64" fill="#fff" stroke="#000" stroke-width="3" stroke-linejoin="round"><path d="M12 4h28l12 12v44H12z"/><path d="M40 4v12h12"/><path d="M22 36l7 7 13-15" stroke-width="4" fill="none"/></svg>
      <div class="info"><b>${esc(name)}</b><span class="mono">${summary}</span></div>
      <div class="acts"><button class="btn primary" data-dl>Download again</button></div>`;
            R.querySelector('[data-dl]').onclick = () => download(blob, name);
            download(blob, name); toast('Images re-encoded');
        } catch (e) {
            $('#result').hidden = false;
            $('#result').innerHTML = `<div class="info"><b>Something went wrong</b><span class="mono">${esc(e.message || e)}</span></div>`;
        }
        btn.disabled = false;
    };

    sync(); drawGrid();
})();