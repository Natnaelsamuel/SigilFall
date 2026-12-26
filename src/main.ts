import * as THREE from 'three';
import './style.css';
import { CONFIG } from './config';
import { startLab } from './fx/lab/lab';
import { startGame } from './game';
import { startModel } from './model/modelPage';
import { PerfOverlay } from './ui/perfOverlay';

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('Missing #app element');

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.35));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
renderer.toneMapping = THREE.NoToneMapping;
renderer.toneMappingExposure = CONFIG.graphics.exposure;
renderer.outputColorSpace = THREE.SRGBColorSpace;
app.appendChild(renderer.domElement);
const perf = new PerfOverlay(renderer);

const params = new URLSearchParams(window.location.search);
if (params.has('model')) startModel(renderer, perf);
else if (params.has('lab')) startLab(renderer, perf);
else startGame(renderer, perf);
