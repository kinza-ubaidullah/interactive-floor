/**
 * Elite Architects - Interactive 3D Floor Plan Logic
 */

let scene, camera, renderer, controls;
let groundFloor, firstFloor, carport, landscape;
let clippingPlane;
let isDayMode = true;
let raycaster, mouse;

const colors = {
    wall: 0xcccccc,
    wallDark: 0x333333,
    glass: 0x88ccff,
    carport: 0x444444,
    ground: 0x1a1a1a,
    grass: 0x2d4c2d,
    accent: 0xc5a059
};

const roomData = {
    'ground-floor': {
        title: 'Spacious Living Area',
        desc: 'The ground floor features an open-plan living room, a modern kitchen, and a dining area designed for comfort.',
        specs: ['1,800 sq.ft', 'Living Room', 'Kitchen', 'Dining']
    },
    'first-floor': {
        title: 'Private Suites',
        desc: 'The first floor houses the master bedroom with an attached balcony and two additional bedrooms for guests.',
        specs: ['1,400 sq.ft', 'Master Suite', '2 Guest Rooms', 'Balcony']
    },
    'carport': {
        title: 'Sheltered Parking',
        desc: 'Modern carport with premium finishes, providing space for two luxury vehicles and easy access to the main entrance.',
        specs: ['350 sq.ft', '2 Car Slots', 'LED Lighting']
    },
    'landscape': {
        title: 'Zen Garden',
        desc: 'Beautifully manicured landscape with drought-resistant grass and ambient architectural lighting.',
        specs: ['800 sq.ft', 'Softscape', 'Night Lighting']
    }
};

// Initialize the application
function init() {
    // 1. Scene Setup
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x0f1115);
    scene.fog = new THREE.FogExp2(0x0f1115, 0.02);

    camera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 0.1, 1000);
    camera.position.set(15, 12, 15);

    renderer = new THREE.WebGLRenderer({ antialias: true, logarithmicDepthBuffer: true });
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.localClippingEnabled = true;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    document.getElementById('scene-container').appendChild(renderer.domElement);

    // 2. Lights
    const ambientLight = new THREE.AmbientLight(0xffffff, 0.6);
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight(0xffffff, 1);
    dirLight.position.set(20, 50, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    scene.add(dirLight);

    const hemiLight = new THREE.HemisphereLight(0xffffff, 0x444444, 0.5);
    scene.add(hemiLight);

    // 3. Clipping Plane
    clippingPlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 10);

    // 4. Geometry Creation
    createModel();

    // 5. Controls
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2.1;

    // 6. Raycaster
    raycaster = new THREE.Raycaster();
    mouse = new THREE.Vector2();
    window.addEventListener('click', onDocumentMouseDown, false);

    // 7. UI Events
    setupUI();

    // Hide loader
    setTimeout(() => {
        document.getElementById('loader').style.opacity = '0';
        setTimeout(() => document.getElementById('loader').style.display = 'none', 500);
    }, 1000);

    animate();
}

function onDocumentMouseDown(event) {
    event.preventDefault();
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const intersects = raycaster.intersectObjects(scene.children, true);

    if (intersects.length > 0) {
        let current = intersects[0].object;
        while (current.parent && !current.userData.roomKey) {
            current = current.parent;
        }
        if (current.userData.roomKey) {
            updateInfoPanel(current.userData.roomKey);
            highlightSidebar(current.userData.roomKey);
        }
    }
}

function updateInfoPanel(key) {
    const data = roomData[key];
    const panel = document.getElementById('info-panel');
    const sidebarRight = document.querySelector('.sidebar.right');
    
    panel.style.opacity = 0;
    
    setTimeout(() => {
        panel.innerHTML = `
            <div class="info-card">
                <button class="close-mobile" onclick="this.closest('.sidebar').classList.remove('mobile-visible')">✕</button>
                <h4>${data.title}</h4>
                <p>${data.desc}</p>
                <div class="specs">
                    ${data.specs.map(s => `<span>${s}</span>`).join('')}
                </div>
            </div>
        `;
        panel.style.opacity = 1;
        
        // Mobile specific: make sidebar visible if on mobile
        if (window.innerWidth <= 1024) {
            sidebarRight.classList.add('mobile-visible');
            // Auto-hide after some time or add a close button
        }
    }, 200);
}

function highlightSidebar(key) {
    document.querySelectorAll('#room-list li').forEach(li => {
        li.classList.remove('active');
        if (li.dataset.room === key) li.classList.add('active');
    });
}

function createModel() {
    const wallMaterial = new THREE.MeshStandardMaterial({ 
        color: colors.wall, 
        clippingPlanes: [clippingPlane],
        clipShadows: true,
        roughness: 0.6,
        metalness: 0.1
    });

    const windowFrameMat = new THREE.MeshStandardMaterial({ 
        color: colors.wallDark,
        clippingPlanes: [clippingPlane]
    });

    const glassMaterial = new THREE.MeshStandardMaterial({ 
        color: colors.glass, 
        transparent: true, 
        opacity: 0.3,
        metalness: 1,
        roughness: 0,
        clippingPlanes: [clippingPlane],
        name: 'glass'
    });

    // Landscape
    const groundGeo = new THREE.PlaneGeometry(100, 100);
    const groundMat = new THREE.MeshStandardMaterial({ color: colors.ground });
    landscape = new THREE.Mesh(groundGeo, groundMat);
    landscape.rotation.x = -Math.PI / 2;
    landscape.receiveShadow = true;
    landscape.userData.roomKey = 'landscape';
    scene.add(landscape);

    // Ground Floor Group
    groundFloor = new THREE.Group();
    groundFloor.userData.roomKey = 'ground-floor';
    
    const wall1 = createBox(8, 3, 0.2, 0, 1.5, 5, wallMaterial); // Front
    const wall2 = createBox(8, 3, 0.2, 0, 1.5, -5, wallMaterial); // Back
    const wall3 = createBox(0.2, 3, 10, 4, 1.5, 0, wallMaterial); // Right
    const wall4 = createBox(0.2, 3, 10, -4, 1.5, 0, wallMaterial); // Left
    const win1 = createBox(3, 2, 0.1, 0, 1.5, 5.05, glassMaterial);
    const frame1 = createBox(3.2, 2.2, 0.1, 0, 1.5, 5.02, windowFrameMat);
    const floorSlab = createBox(10, 0.2, 12, 0, 0.1, 0, wallMaterial);
    const midSlab = createBox(10, 0.2, 12, 0, 3.1, 0, wallMaterial);

    groundFloor.add(wall1, wall2, wall3, wall4, win1, frame1, floorSlab, midSlab);
    scene.add(groundFloor);

    // First Floor Group
    firstFloor = new THREE.Group();
    firstFloor.userData.roomKey = 'first-floor';

    const ffWall1 = createBox(6, 3, 0.2, -1, 4.7, 4, wallMaterial);
    const ffWall2 = createBox(6, 3, 0.2, -1, 4.7, -4, wallMaterial);
    const ffWall3 = createBox(0.2, 3, 8, 2, 4.7, 0, wallMaterial);
    const ffWall4 = createBox(0.2, 3, 8, -4, 4.7, 0, wallMaterial);
    const ffRoof = createBox(7, 0.2, 9, -1, 6.2, 0, wallMaterial);
    const ffWin = createBox(0.1, 1.5, 4, -4.05, 4.7, 0, glassMaterial);
    const ffFrame = createBox(0.1, 1.7, 4.2, -4.02, 4.7, 0, windowFrameMat);

    firstFloor.add(ffWall1, ffWall2, ffWall3, ffWall4, ffRoof, ffWin, ffFrame);
    scene.add(firstFloor);

    // Carport
    carport = new THREE.Group();
    carport.userData.roomKey = 'carport';

    const cpRoof = createBox(5, 0.1, 7, 6.5, 2.8, 2, new THREE.MeshStandardMaterial({ color: 0x222222, clippingPlanes: [clippingPlane] }));
    const p1 = createBox(0.2, 2.8, 0.2, 4.2, 1.4, 5, wallMaterial);
    const p2 = createBox(0.2, 2.8, 0.2, 8.8, 1.4, 5, wallMaterial);
    carport.add(cpRoof, p1, p2);
    scene.add(carport);
}

function createBox(w, h, d, x, y, z, mat) {
    const geo = new THREE.BoxGeometry(w, h, d);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
}

function setupUI() {
    const slider = document.getElementById('section-slider');
    slider.addEventListener('input', (e) => {
        clippingPlane.constant = parseFloat(e.target.value);
    });

    const viewBtns = document.querySelectorAll('.view-controls button');
    const resetBtns = () => viewBtns.forEach(b => b.classList.remove('active'));

    document.getElementById('view-front').onclick = (e) => { resetBtns(); e.target.classList.add('active'); moveCamera(0, 5, 20); };
    document.getElementById('view-back').onclick = (e) => { resetBtns(); e.target.classList.add('active'); moveCamera(0, 5, -20); };
    document.getElementById('view-left').onclick = (e) => { resetBtns(); e.target.classList.add('active'); moveCamera(-20, 5, 0); };
    document.getElementById('view-right').onclick = (e) => { resetBtns(); e.target.classList.add('active'); moveCamera(20, 5, 0); };
    document.getElementById('view-34').onclick = (e) => { resetBtns(); e.target.classList.add('active'); moveCamera(15, 12, 15); };
    document.getElementById('view-top').onclick = (e) => { resetBtns(); e.target.classList.add('active'); moveCamera(0, 30, 0); };
    
    document.getElementById('view-section').onclick = (e) => {
        resetBtns();
        e.target.classList.add('active');
        moveCamera(0, 5, 20);
        clippingPlane.constant = 0;
        slider.value = 0;
    };

    document.getElementById('toggle-ground').onclick = (e) => {
        groundFloor.visible = !groundFloor.visible;
        e.target.classList.toggle('active');
    };
    document.getElementById('toggle-first').onclick = (e) => {
        firstFloor.visible = !firstFloor.visible;
        e.target.classList.toggle('active');
    };
    document.getElementById('toggle-full').onclick = () => {
        groundFloor.visible = true;
        firstFloor.visible = true;
        document.getElementById('toggle-ground').classList.add('active');
        document.getElementById('toggle-first').classList.add('active');
    };

    document.getElementById('btn-day-night').onclick = (e) => {
        isDayMode = !isDayMode;
        if (isDayMode) {
            scene.background = new THREE.Color(0x0f1115);
            scene.fog.color = new THREE.Color(0x0f1115);
            e.target.innerText = "Day Mode";
            gsap.to(scene.children[0], { intensity: 0.6, duration: 1 });
            gsap.to(scene.children[1], { intensity: 1, duration: 1 });
            
            // Remove glow
            scene.traverse(obj => {
                if (obj.material && obj.material.name === 'glass') {
                    gsap.to(obj.material.emissive, { r: 0, g: 0, b: 0, duration: 1 });
                }
            });
        } else {
            scene.background = new THREE.Color(0x020205);
            scene.fog.color = new THREE.Color(0x020205);
            e.target.innerText = "Night Mode";
            gsap.to(scene.children[0], { intensity: 0.1, duration: 1 });
            gsap.to(scene.children[1], { intensity: 0.2, duration: 1 });
            
            // Add glow
            scene.traverse(obj => {
                if (obj.material && obj.material.name === 'glass') {
                    gsap.to(obj.material.emissive, { r: 0.2, g: 0.4, b: 0.8, duration: 1 });
                }
            });
        }
    };

    document.getElementById('btn-fullscreen').onclick = () => {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen();
        else document.exitFullscreen();
    };

    document.querySelectorAll('#room-list li').forEach(li => {
        li.onclick = () => {
            highlightSidebar(li.dataset.room);
            updateInfoPanel(li.dataset.room);
            
            const room = li.dataset.room;
            if (room === 'first-floor') moveCamera(-5, 8, 10);
            if (room === 'ground-floor') moveCamera(5, 5, 12);
            if (room === 'carport') moveCamera(10, 4, 8);
            if (room === 'landscape') moveCamera(0, 10, 25);
        };
    });
}

function moveCamera(x, y, z) {
    gsap.to(camera.position, {
        x: x,
        y: y,
        z: z,
        duration: 1.5,
        ease: "power2.inOut",
        onUpdate: () => controls.update()
    });
}

function animate() {
    requestAnimationFrame(animate);
    controls.update();
    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

init();
