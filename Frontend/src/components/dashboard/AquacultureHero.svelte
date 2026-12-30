<script lang="ts">
  import { onMount } from 'svelte'
  import * as THREE from 'three'
  import eelImage from '../../assets/eel-banner-v4.png'
  import mobileEelImage from '../../assets/eel-banner-mobile.webp'

  let { onAnalyzeVideo, onReports, onInsight, length, weight, confidence, sizeSource }: { onAnalyzeVideo: () => void; onReports: () => void; onInsight: () => void; length?: string; weight?: string; confidence?: string; sizeSource?: string } = $props()
  let canvas: HTMLCanvasElement

  onMount(() => {
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5))
    renderer.setClearColor(0x000000, 0)
    const scene = new THREE.Scene()
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 20)
    camera.position.z = 5
    const fish: { group: THREE.Group; speed: number; phase: number; baseY: number }[] = []
    const body = new THREE.Shape()
    body.moveTo(-0.18, 0); body.quadraticCurveTo(-0.02, 0.09, 0.19, 0); body.quadraticCurveTo(-0.02, -0.09, -0.18, 0)
    const bodyGeometry = new THREE.ShapeGeometry(body, 16)
    const tailGeometry = new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.16, 0, 0), new THREE.Vector3(-0.27, 0.08, 0), new THREE.Vector3(-0.27, -0.08, 0), new THREE.Vector3(-0.16, 0, 0)])
    const material = new THREE.MeshBasicMaterial({ color: 0x8df8cb, transparent: true, opacity: 0.66, side: THREE.DoubleSide })
    for (let i = 0; i < 4; i++) {
      const group = new THREE.Group()
      group.add(new THREE.Mesh(bodyGeometry, material))
      group.add(new THREE.Line(tailGeometry, new THREE.LineBasicMaterial({ color: 0x8df8cb, transparent: true, opacity: 0.58 })))
      group.scale.setScalar(i === 0 ? 1 : 0.55 + (i % 2) * 0.12)
      group.position.set(-0.8 + i * 0.48, -0.35 + i * 0.22, 0)
      scene.add(group)
      fish.push({ group, speed: 0.11 + i * 0.018, phase: i * 1.7, baseY: group.position.y })
    }
    const resize = () => {
      const { width, height } = canvas.getBoundingClientRect()
      renderer.setSize(width, height, false)
      camera.left = -width / height
      camera.right = width / height
      camera.top = 1
      camera.bottom = -1
      camera.updateProjectionMatrix()
    }
    const observer = new ResizeObserver(resize)
    observer.observe(canvas)
    resize()
    const clock = new THREE.Clock()
    let frame = 0
    let elapsed = 0
    const animate = () => {
      frame = requestAnimationFrame(animate)
      const delta = Math.min(clock.getDelta(), 0.04)
      elapsed += delta
      fish.forEach(({ group, speed, phase, baseY }) => {
        group.position.x += speed * delta
        if (group.position.x > 1.12) group.position.x = -1.12
        group.position.y = baseY + Math.sin(elapsed * 1.5 + phase) * 0.045
        group.rotation.z = Math.sin(elapsed * 1.2 + phase) * 0.04
      })
      renderer.render(scene, camera)
    }
    animate()
    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      bodyGeometry.dispose(); tailGeometry.dispose(); material.dispose()
      scene.traverse((object) => { if (object instanceof THREE.Mesh) { object.geometry.dispose(); if (Array.isArray(object.material)) object.material.forEach((item) => item.dispose()); else object.material.dispose() } })
      renderer.dispose()
    }
  })
</script>

<section class="aquaculture-hero">
  <picture class="hero-background">
    <source media="(max-width: 700px)" srcset={mobileEelImage} />
    <img src={eelImage} alt="Sidat berenang di kolam budidaya" />
  </picture>
  <div class="hero-shade"></div>
  <canvas bind:this={canvas} class="hero-fish-canvas" aria-hidden="true"></canvas>
  <div class="hero-copy">
    <span class="hero-eyebrow"><i></i> AQUACULTURE INTELLIGENCE</span>
    <h2>Monitoring &amp; Analisis<br />Budidaya Sidat dengan <em>AI</em></h2>
    <p>Deteksi sidat dari video, lihat estimasi ukuran,<br />dan pantau riwayat analisis.</p>
    <div class="hero-actions">
      <button class="hero-primary" onclick={onAnalyzeVideo}><span>▶</span> Analisis Video</button>
      <button class="hero-secondary" onclick={onReports}><span>▤</span> Lihat Laporan</button>
      <button class="hero-secondary insight-button" onclick={onInsight}><span>✧</span> Insight Analisis</button>
    </div>
  </div>
  <aside class="hero-detection">
    <div class="detection-heading"><b><i></i> Hasil Deteksi Terbaru</b></div>
    <div class="detection-content">
      <div class="detection-fish" aria-hidden="true"><svg viewBox="0 0 100 60"><path d="M15 30c14-19 43-22 62-5l15-12v34L77 35c-19 17-48 14-62-5Z"/><circle cx="29" cy="26" r="2"/></svg></div>
      <dl><div><dt>Panjang Rata-rata</dt><dd>{length ?? "—"}{#if length} <small>cm</small>{/if}</dd></div><div><dt>Berat Rata-rata</dt><dd>{weight ?? "—"}{#if weight} <small>g</small>{/if}</dd></div><div><dt>Keyakinan AI</dt><dd class="mint-text">{confidence ? confidence + "%" : "—"}</dd></div></dl>
    </div>
    {#if sizeSource}<small class="latest-size-source">{sizeSource}</small>{/if}
  </aside>
</section>

<style>
  .aquaculture-hero{height:182px;position:relative;isolation:isolate;overflow:hidden;border-radius:17px;background:#075947;color:#fff;box-shadow:0 12px 26px rgba(10,81,64,.13)}
  .hero-background,.hero-shade{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
  .hero-background img{display:block;width:100%;height:100%;object-fit:cover;object-position:center 50%}
  .hero-shade{z-index:-1;background:linear-gradient(90deg,rgba(0,42,40,.88) 0%,rgba(0,47,44,.76) 37%,rgba(0,53,45,.18) 76%,rgba(0,48,42,.12))}
  .hero-fish-canvas{position:absolute;inset:0 0 0 36%;width:64%;height:100%;pointer-events:none;opacity:.28;z-index:0}
  .hero-copy{position:absolute;left:20px;top:14px;z-index:1}
  .hero-eyebrow{display:inline-flex;align-items:center;gap:6px;padding:4px 8px;border-radius:10px;background:rgba(0,51,44,.73);font-size:8px;font-weight:800;letter-spacing:.02em;color:#c5f8e7}
  .hero-eyebrow i,.detection-heading>b i{width:7px;height:7px;border-radius:50%;background:#40eea8;box-shadow:0 0 9px #40eea8}
  .hero-copy h2{font-size:21px;line-height:1.03;letter-spacing:-.035em;margin:7px 0 4px;font-weight:800}
  .hero-copy h2 em{color:#3eff8c;font-style:normal}
  .hero-copy p{font-size:10.5px;line-height:1.4;color:#d4f3e8;margin:0}
  .hero-actions{display:flex;gap:8px;margin-top:8px}
  .hero-actions button{height:27px;padding:0 11px;border-radius:7px;font-size:9.5px;font-weight:750;cursor:pointer}
  .hero-actions button span{margin-right:4px}
  .hero-primary{border:0;background:#8df4b3;color:#063f35}
  .hero-secondary{border:1px solid rgba(187,248,225,.55);background:rgba(0,61,52,.35);color:#f2fff9}
  .hero-actions button:hover{filter:brightness(1.08);transform:translateY(-1px)}
  .hero-detection{position:absolute;z-index:2;left:67%;top:14px;width:262px;padding:9px 11px 8px;border:1px solid rgba(131,255,204,.5);border-radius:12px;background:rgba(0,65,51,.82);backdrop-filter:blur(8px);box-shadow:0 10px 24px rgba(0,35,28,.2)}
  .detection-heading{display:flex;align-items:center;justify-content:space-between;font-size:10px;color:#edfff7}
  .detection-heading>b{display:flex;align-items:center;gap:6px}.detection-heading>b i{width:6px;height:6px}
  .latest-size-source{display:block;margin-top:4px;color:#b9e4d6;font-size:9px}
  .detection-content{display:flex;align-items:center;gap:12px;padding:6px 0}
  .detection-fish{width:82px;height:48px;display:grid;place-items:center;border:1px solid rgba(60,228,167,.36);border-radius:8px;background:radial-gradient(ellipse,rgba(50,255,192,.23),rgba(0,75,60,.48))}
  .detection-fish svg{width:55px;fill:#48e8bd;filter:drop-shadow(0 0 6px #21ffc2)}
  .detection-fish circle{fill:#064e43}
  dl{margin:0;flex:1}dl div{display:flex;justify-content:space-between;gap:8px;margin:4px 0;font-size:9.5px}dt{color:#c7e8dc}dd{margin:0;font-weight:800;color:#fff}dd small{font-weight:500;color:#b9e4d6}.mint-text{color:#64ffae}
  @media (max-width: 1199px), (max-width: 1366px) and (pointer: coarse) {
    .aquaculture-hero{display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);align-items:center;gap:16px;height:auto;padding:18px}
    .hero-copy,.hero-detection{position:relative;inset:auto;min-width:0}
    .hero-copy h2{font-size:clamp(21px,3vw,30px);line-height:1.12;margin:9px 0 6px}
    .hero-copy p{font-size:12px}
    .hero-actions{flex-wrap:wrap;gap:6px;margin-top:12px}
    .hero-actions button{height:auto;min-height:36px;font-size:11px}
    .hero-detection{width:100%;max-width:300px;justify-self:end}
    .detection-heading,dl div{font-size:11px}
    .detection-fish{width:54px;height:40px;flex:none}
    .detection-fish svg{width:39px}
  }
  @media (max-width: 700px) {
    .aquaculture-hero{grid-template-columns:minmax(0,1fr);gap:14px;padding:15px}
    .hero-background img{object-fit:fill}
    .hero-fish-canvas{visibility:hidden}
    .hero-shade{background:linear-gradient(145deg,#00292380,transparent 49%),linear-gradient(0deg,#00272175,transparent 44%)}
    .hero-detection{margin-top:clamp(32px,10vw,54px);max-width:268px;justify-self:start;padding:8px 10px}
    .detection-content{gap:9px;padding:3px 0 0}
    .detection-fish{width:42px;height:34px}
    .detection-fish svg{width:32px}
    dl div{margin:3px 0}
    .hero-actions button{min-height:40px}
    .hero-copy p br{display:none}
  }
</style>
