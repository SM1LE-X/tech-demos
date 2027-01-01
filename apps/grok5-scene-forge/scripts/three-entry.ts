import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";

(window as unknown as Record<string, unknown>).THREE = THREE;
(window as unknown as Record<string, unknown>).OrbitControls = OrbitControls;
