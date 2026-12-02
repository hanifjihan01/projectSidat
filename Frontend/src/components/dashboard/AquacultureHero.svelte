<script lang="ts">
  import { onMount } from 'svelte'
  import * as THREE from 'three'
  import eelImage from '../../assets/eel-banner-v4.png'

  let { onAnalyzeVideo, onReports, onInsight }: { onAnalyzeVideo: () => void; onReports: () => void; onInsight: () => void } = $props()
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
  <img class="hero-background" src={eelImage} alt="Sidat berenang di kolam budidaya" />
  <div class="hero-shade"></div>
  <canvas bind:this={canvas} class="hero-fish-canvas" aria-hidden="true"></canvas>
  <div class="hero-copy">
    <span class="hero-eyebrow"><i></i> AQUACULTURE INTELLIGENCE</span>
    <h2>Monitoring &amp; Analisis<br />Budidaya Sidat dengan <em>AI</em></h2>
    <p>Deteksi populasi, ukur pertumbuhan, pantau kesehatan,<br />dan jaga kualitas air secara real-time.</p>
    <div class="hero-actions">
      <button class="hero-primary" onclick={onAnalyzeVideo}><span>▶</span> Analisis Video</button>
      <button class="hero-secondary" onclick={onReports}><span>▤</span> Lihat Laporan</button>
      <button class="hero-secondary insight-button" onclick={onInsight}><span>✧</span> Insight AI ✨</button>
    </div>
  </div>
  <aside class="hero-detection">
    <div class="detection-heading"><b><i></i> Hasil Deteksi Terbaru</b><span><i></i> Real-time</span></div>
    <div class="detection-content">
      <div class="detection-fish" aria-hidden="true"><svg viewBox="0 0 100 60"><path d="M15 30c14-19 43-22 62-5l15-12v34L77 35c-19 17-48 14-62-5Z"/><circle cx="29" cy="26" r="2"/></svg></div>
      <dl><div><dt>Panjang Rata-rata</dt><dd>64.2 <small>cm</small></dd></div><div><dt>Berat Rata-rata</dt><dd>265 <small>g</small></dd></div><div><dt>Keyakinan AI</dt><dd class="mint-text">98.7%</dd></div></dl>
    </div>
    <div class="detection-health"><span>✓</span> Kondisi Budidaya <b>Optimal</b></div>
  </aside>
</section>

<style>
  .aquaculture-hero{height:182px;position:relative;isolation:isolate;overflow:hidden;border-radius:17px;background:#075947;color:#fff;box-shadow:0 12px 26px rgba(10,81,64,.13)}
  .hero-background,.hero-shade{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
  .hero-background{object-position:center 50%}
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
  .detection-heading>span{padding:3px 6px;border-radius:8px;background:rgba(45,220,131,.17);color:#a4ffd1;font-size:8px;text-transform:none}
  .detection-heading>span i{display:inline-block;width:5px;height:5px;margin-right:3px;border-radius:50%;background:#14d879}
  .detection-content{display:flex;align-items:center;gap:12px;padding:6px 0}
  .detection-fish{width:82px;height:48px;display:grid;place-items:center;border:1px solid rgba(60,228,167,.36);border-radius:8px;background:radial-gradient(ellipse,rgba(50,255,192,.23),rgba(0,75,60,.48))}
  .detection-fish svg{width:55px;fill:#48e8bd;filter:drop-shadow(0 0 6px #21ffc2)}
  .detection-fish circle{fill:#064e43}
  dl{margin:0;flex:1}dl div{display:flex;justify-content:space-between;gap:8px;margin:4px 0;font-size:9.5px}dt{color:#c7e8dc}dd{margin:0;font-weight:800;color:#fff}dd small{font-weight:500;color:#b9e4d6}.mint-text{color:#64ffae}
  .detection-health{border-top:1px solid rgba(185,255,221,.17);padding-top:6px;display:flex;align-items:center;gap:6px;color:#c5eddf;font-size:9.5px}
  .detection-health span{display:grid;place-items:center;width:14px;height:14px;border-radius:50%;background:#35dfa0;color:#00563f;font-weight:900}.detection-health b{margin-left:auto;color:#8cf4c1}
  @media(max-width:1000px){.hero-detection{left:auto;right:14px}.hero-copy{left:20px}.hero-copy h2{font-size:19px}}
  @media(max-width:700px){.aquaculture-hero{height:230px;border-radius:13px}.hero-background{object-position:30% center}.hero-shade{background:linear-gradient(90deg,rgba(0,50,43,.96),rgba(0,63,50,.72) 68%,rgba(0,70,53,.36))}.hero-copy{top:15px;left:15px}.hero-copy h2{font-size:19px;margin:7px 0 4px}.hero-copy p{font-size:9px}.hero-actions{margin-top:8px}.hero-actions button{height:25px;padding:0 8px;font-size:8px}.hero-detection{left:auto;right:12px;top:auto;bottom:10px;width:220px;padding:7px 9px}.detection-content{padding:5px 0}.detection-fish{width:55px;height:36px}.detection-fish svg{width:42px}.detection-health{padding-top:4px}.hero-fish-canvas{left:28%;width:72%}}
  @media(max-width:380px){.hero-detection{width:198px;right:8px}.insight-button{display:none}.hero-copy p br{display:none}.hero-copy p{max-width:205px}}
</style>
