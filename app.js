// Semiconductor Oxidation Simulator Javascript
// Core Engine: Stoichiometry, Deal-Grove Model, HTML5 Canvas Rendering

document.addEventListener("DOMContentLoaded", () => {
    // -------------------------------------------------------------------------
    // 1. DOM Elements
    // -------------------------------------------------------------------------
    const dryOxRadio = document.getElementById("dryOx");
    const wetOxRadio = document.getElementById("wetOx");
    const gasMoleSlider = document.getElementById("gasMole");
    const tempSlider = document.getElementById("temp");
    const timeSlider = document.getElementById("time");

    const gasMoleVal = document.getElementById("gasMoleVal");
    const tempVal = document.getElementById("tempVal");
    const timeVal = document.getElementById("timeVal");

    const startBtn = document.getElementById("startBtn");
    const resetBtn = document.getElementById("resetBtn");
    const theoryBtn = document.getElementById("theoryBtn");
    const nextMissionBtn = document.getElementById("nextMissionBtn");

    const theoryModal = document.getElementById("theoryModal");
    const closeTheoryBtn = document.getElementById("closeTheoryBtn");

    // Dashboard Outputs
    const chemicalFormula = document.getElementById("chemicalFormula");
    const gasNameCol = document.getElementById("gasNameCol");
    const chamberStatus = document.getElementById("chamberStatus");

    // Table mole cells
    const t1Si = document.getElementById("t1Si");
    const t1Gas = document.getElementById("t1Gas");
    const t1Sio = document.getElementById("t1Sio");
    const t2Si = document.getElementById("t2Si");
    const t2Gas = document.getElementById("t2Gas");
    const t2Sio = document.getElementById("t2Sio");
    const t3Si = document.getElementById("t3Si");
    const t3Gas = document.getElementById("t3Gas");
    const t3Sio = document.getElementById("t3Sio");

    // Result card
    const reactantCard = document.getElementById("reactantCard");
    const resultIcon = document.getElementById("resultIcon");
    const resultTitle = reactantCard.querySelector(".result-title");
    const resultDesc = reactantCard.querySelector(".result-desc");

    // Final Outputs
    const finalThick = document.getElementById("finalThick");
    const gasEff = document.getElementById("gasEff");
    const energyUsed = document.getElementById("energyUsed");
    const processCost = document.getElementById("processCost");
    const missionText = document.getElementById("missionText");

    // Tip Modal Elements
    const tipModal = document.getElementById("tipModal");
    const tipModalTitle = document.getElementById("tipModalTitle");
    const tipModalBody = document.getElementById("tipModalBody");
    const closeTipBtn = document.getElementById("closeTipBtn");
    const helpBtns = document.querySelectorAll(".help-btn");

    // Canvases
    const chamberCanvas = document.getElementById("chamberCanvas");
    const chartCanvas = document.getElementById("chartCanvas");

    const ctxChamber = chamberCanvas.getContext("2d");
    const ctxChart = chartCanvas.getContext("2d");

    // -------------------------------------------------------------------------
    // 2. Constants & Variables
    // -------------------------------------------------------------------------
    const INITIAL_SI_MOLE = 2.0; // Silicon on wafer is fixed at 2.0 mol
    let particles = [];
    let animationFrameId = null;
    let isRunning = false;
    let progress = 0; // 0 to 100%
    let growthHistory = []; // to plot the chart

    // Simulation Configs
    let currentOxType = "dry"; // dry or wet
    let currentGasMole = 2.0;
    let currentTemp = 1000;
    let currentTimeLimit = 60; // minutes

    // Cost/Energy Constants
    const DRY_GAS_UNIT_COST = 1200; // 1 mol O2 = 1,200원
    const WET_GAS_UNIT_COST = 400;  // 1 mol H2O = 400원 (상대적으로 저렴)
    const BASE_CHAMBER_POWER = 5.0; // 기본 전력 5kW

    // Deal-Grove Coefficients simplified
    // A/B rates based on dry vs wet & temperature
    const getOxConstants = (type, temp) => {
        // Temperature scaling factor (Arrhenius-like simplified)
        const eFactor = Math.exp(-12000 / (8.314 * (temp + 273.15)));
        const scale = eFactor * 1.5e6; // Tuning multiplier
        
        if (type === "dry") {
            return {
                B: scale * 0.08, // parabolic rate constant (diffusion limit)
                A: 0.15          // linear rate constant (reaction limit)
            };
        } else {
            return {
                B: scale * 0.65, // Wet oxidation is roughly 5~10x faster
                A: 0.05
            };
        }
    };

    // Variable Tip Contents
    const tipContents = {
        oxType: {
            title: "건식 산화(Dry) vs 습식 산화(Wet) 완벽 비교",
            body: `
                <h3>1. 건식 산화 (Dry Oxidation)</h3>
                <p>산소 가스(O₂)만을 사용하여 산화막을 성장시키는 공정입니다.</p>
                <ul>
                    <li>반응식: <code>Si + O₂ &rarr; SiO₂</code></li>
                    <li>막질 특징: 산화막의 밀도가 높고 절연 특성이 매우 우수합니다 (Gate Oxide 등에 사용).</li>
                    <li>성장 속도: 성장 속도가 매우 느려 얇은 막을 만들 때 사용됩니다.</li>
                </ul>
                <h3>2. 습식 산화 (Wet Oxidation)</h3>
                <p>수증기(H₂O) 가스를 사용하여 산화막을 성장시키는 공정입니다.</p>
                <ul>
                    <li>반응식: <code>Si + 2H₂O &rarr; SiO₂ + 2H₂ + 에너지</code></li>
                    <li>막질 특징: 산화막 내부에 수소 결합과 결함이 비교적 많아 밀도가 낮습니다.</li>
                    <li>성장 속도: H₂O의 실리콘 내부 확산 속도가 O₂보다 훨씬 빠르기 때문에 <strong>성장 속도가 약 5~10배 빠릅니다</strong> (두꺼운 Field Oxide 등에 사용).</li>
                </ul>
            `
        },
        gas: {
            title: "가스 주입량 (Gas Flow Mole)의 영향",
            body: `
                <h3>1. 화학양론과 한계 반응물</h3>
                <p>웨이퍼 표면의 Silicon(Si) 원자 개수(2.0 mol 고정)에 비해 가스가 너무 적게 공급되면 <strong>가스가 한계 반응물</strong>이 되어 산화 반응이 일어날 수 있는 최대치가 제한됩니다.</p>
                <h3>2. 공정 효율 및 경제성</h3>
                <p>가스를 화학양론적 비율 이상으로 주입하면 실리콘이 모두 소모되어 반응이 포화되며, <strong>남은 가스는 반응하지 못하고 폐가스로 배출</strong>되어 가스 비용 낭비를 초래합니다.</p>
            `
        },
        temp: {
            title: "공정 온도 (Temperature)의 영향",
            body: `
                <h3>1. 반응 속도 지수적 증가</h3>
                <p>온도가 증가하면 반응 분자들의 활성화 에너지를 넘을 확률이 높아져 **산화막 성장 상수(B, A)**가 Arrhenius 관계식에 따라 기하급수적으로 증가합니다.</p>
                <h3>2. 에너지 사용량과 비용 증가</h3>
                <p>챔버 온도를 고온(1200°C 등)으로 유지하기 위해선 **히터의 전력 소모(kW)**가 급증하여 결과적으로 총 에너지 비용이 높게 청구됩니다.</p>
            `
        },
        time: {
            title: "공정 시간 (Time)의 영향",
            body: `
                <h3>1. 성장 특성의 변화 (Deal-Grove 모델)</h3>
                <p>초기 짧은 시간 동안은 표면 화학 반응 속도가 성장을 결정하므로 **시간에 비례하여 선형적으로 성장**합니다. 그러나 시간이 지날수록 가스 분자가 이미 자라난 산화막을 뚫고 들어가 실리콘 경계면까지 확산되어야 하므로 **시간의 제곱근(√t)에 비례하는 포물선형 성장**으로 속도가 정체됩니다.</p>
                <h3>2. 누적 에너지 비례</h3>
                <p>시간이 늘어날수록 챔버 가동 시간이 정비례하므로 **에너지 누적 소비량(kWh)이 선형적으로 늘어납니다.**</p>
            `
        }
    };

    // Mission Pool
    const missions = [
        {
            text: "미션: 건식 산화(Dry O₂) 모드에서 O₂ 2.0 mol과 Si 2.0 mol을 반응시켰을 때 한계 반응물은 무엇일까요? 공정을 직접 개시하여 양론비(1:1)의 균형을 확인해보세요.",
            validate: (type, gas, temp, time) => type === "dry" && gas === 2.0
        },
        {
            text: "미션: 습식 산화(Wet H₂O) 모드에서 Si 2.0 mol을 완벽하게 다 소모(생성량 2.0 mol) 시키기 위해 필요한 최소 H₂O 가스의 몰 수를 화학 반응식 계수비를 보고 계산하여 주입해 보세요.",
            validate: (type, gas, temp, time) => type === "wet" && gas >= 4.0
        },
        {
            text: "미션: 온도를 1200°C 최대로 높이고 O₂ 가스를 과량(5.0 mol 이상) 주입하여 가장 짧은 시간(30분 이하) 안에 45nm 이상의 완벽하게 조밀한 고품질 산화막을 생성해 보세요.",
            validate: (type, gas, temp, time) => type === "dry" && gas >= 5.0 && temp === 1200 && time <= 30
        }
    ];
    let currentMissionIdx = 0;

    // -------------------------------------------------------------------------
    // 3. UI Update Helpers
    // -------------------------------------------------------------------------
    const updateInputs = () => {
        currentGasMole = parseFloat(gasMoleSlider.value);
        currentTemp = parseInt(tempSlider.value);
        currentTimeLimit = parseInt(timeSlider.value);
        currentOxType = dryOxRadio.checked ? "dry" : "wet";

        gasMoleVal.innerText = `${currentGasMole.toFixed(1)} mol`;
        tempVal.innerText = `${currentTemp} °C`;
        timeVal.innerText = `${currentTimeLimit} min`;

        if (currentOxType === "dry") {
            chemicalFormula.innerHTML = `Si + O₂ &rarr; SiO₂`;
            gasNameCol.innerText = "O₂ (Gas)";
        } else {
            chemicalFormula.innerHTML = `Si + 2H₂O &rarr; SiO₂ + 2H₂`;
            gasNameCol.innerText = "H₂O (Gas)";
        }

        // Live reset values if not running
        if (!isRunning) {
            resetMetricsAndDashboard();
        }
    };

    const resetMetricsAndDashboard = () => {
        // Table resets
        t1Si.innerText = `${INITIAL_SI_MOLE.toFixed(2)} mol`;
        t1Gas.innerText = `${currentGasMole.toFixed(2)} mol`;
        t1Sio.innerText = "0.00 mol";

        t2Si.innerText = "-0.00 mol";
        t2Gas.innerText = "-0.00 mol";
        t2Sio.innerText = "+0.00 mol";

        t3Si.innerText = `${INITIAL_SI_MOLE.toFixed(2)} mol`;
        t3Gas.innerText = `${currentGasMole.toFixed(2)} mol`;
        t3Sio.innerText = "0.00 mol";

        // Gauges
        finalThick.innerText = "0.00 nm";
        gasEff.innerText = "0.0 %";
        energyUsed.innerText = "0.0 kWh";
        processCost.innerText = "0 원";

        // Status Card
        reactantCard.className = "result-card";
        resultIcon.innerText = "💡";
        resultTitle.innerText = "반도체 화학 분석 대기 중";
        resultDesc.innerText = "가스량과 온도를 변경한 후 공정 개시(Run) 버튼을 클릭하세요.";

        growthHistory = [];
        progress = 0;
        chamberStatus.innerText = "IDLE";
        chamberStatus.className = "chamber-status";
        
        drawChamberIdle();
        drawChartIdle();
    };

    // -------------------------------------------------------------------------
    // 4. Stoichiometry (몰 수 계산 엔진)
    // -------------------------------------------------------------------------
    const runChemicalCalculations = () => {
        const gasInput = currentGasMole;
        const siAvailable = INITIAL_SI_MOLE;
        
        let gasRequiredRatio = 1.0; // dry default
        if (currentOxType === "wet") {
            gasRequiredRatio = 2.0; // Si + 2H2O -> SiO2 + 2H2
        }

        // Stoichiometry Math
        // Max SiO2 that can be made based on Gas
        const maxSio2ByGas = gasInput / gasRequiredRatio;
        // Max SiO2 that can be made based on Silicon
        const maxSio2BySi = siAvailable;

        // Limiting Reactant check
        let limitingReactant = "";
        let reactedSiO2 = 0;

        if (maxSio2ByGas < maxSio2BySi) {
            limitingReactant = "gas";
            reactedSiO2 = maxSio2ByGas;
        } else if (maxSio2ByGas > maxSio2BySi) {
            limitingReactant = "silicon";
            reactedSiO2 = maxSio2BySi;
        } else {
            limitingReactant = "balanced";
            reactedSiO2 = maxSio2BySi;
        }

        const reactedSi = reactedSiO2;
        const reactedGas = reactedSiO2 * gasRequiredRatio;

        const finalSi = siAvailable - reactedSi;
        const finalGas = gasInput - reactedGas;

        // Final Thickness using Deal-Grove Model
        // Tox = sqrt(B * (t + tau))
        const { B, A } = getOxConstants(currentOxType, currentTemp);
        // We scale the thickness by how much reaction actually occurred (ratio of SiO2 created vs theoretical maximum possible if no limits)
        const chemicalEfficiency = reactedSiO2 / maxSio2BySi; 
        
        // Simple parabolic growth scaled by chemical efficiency
        const theoreticalMaxThick = Math.sqrt(B * currentTimeLimit) * 100; // in nm
        const finalThicknessValue = theoreticalMaxThick * chemicalEfficiency;

        const gasEfficiencyPercent = (reactedGas / gasInput) * 100;

        // Energy / Cost Calculations
        // Power consumption increases exponentially with temp
        const tempDiff = currentTemp - 800; // 0 to 400
        const tempPowerMultiplier = 1 + (tempDiff / 100) * 1.5; // Up to 7x power at 1200
        const finalPowerRate = BASE_CHAMBER_POWER * tempPowerMultiplier; // kW
        const finalEnergyUsed = finalPowerRate * (currentTimeLimit / 60); // kWh
        
        // Cost: Gas Cost + Electric Cost (150 won per kWh)
        const gasUnitCost = currentOxType === "dry" ? DRY_GAS_UNIT_COST : WET_GAS_UNIT_COST;
        const finalGasCost = gasInput * gasUnitCost;
        const finalElectricCost = finalEnergyUsed * 150;
        const finalTotalCost = Math.round(finalGasCost + finalElectricCost);

        return {
            reactedSi,
            reactedGas,
            reactedSiO2,
            finalSi,
            finalGas,
            finalThicknessValue,
            gasEfficiencyPercent,
            limitingReactant,
            finalEnergyUsed,
            finalTotalCost
        };
    };

    // -------------------------------------------------------------------------
    // 5. Canvas Animation & Chart Rendering
    // -------------------------------------------------------------------------
    const resizeCanvases = () => {
        const containerChamber = chamberCanvas.parentElement;
        chamberCanvas.width = containerChamber.clientWidth;
        chamberCanvas.height = 320;

        const containerChart = chartCanvas.parentElement;
        chartCanvas.width = containerChart.clientWidth;
        chartCanvas.height = 240;

        if (!isRunning) {
            drawChamberIdle();
            drawChartIdle();
        }
    };

    const drawChamberIdle = () => {
        const w = chamberCanvas.width;
        const h = chamberCanvas.height;
        ctxChamber.clearRect(0, 0, w, h);

        // Wafer Base (Dark gray silicon layer)
        ctxChamber.fillStyle = "#2c3545";
        ctxChamber.fillRect(40, h - 80, w - 80, 40);

        // Grid Lines (Chamber feel)
        ctxChamber.strokeStyle = "rgba(0, 225, 255, 0.05)";
        ctxChamber.lineWidth = 1;
        for (let x = 0; x < w; x += 30) {
            ctxChamber.beginPath();
            ctxChamber.moveTo(x, 0);
            ctxChamber.lineTo(x, h);
            ctxChamber.stroke();
        }

        // Wafer Core label
        ctxChamber.fillStyle = "#ffffff";
        ctxChamber.font = "bold 13px 'Space Grotesk'";
        ctxChamber.textAlign = "center";
        ctxChamber.fillText("Si WAFER", w / 2, h - 55);
    };

    const drawChartIdle = () => {
        const w = chartCanvas.width;
        const h = chartCanvas.height;
        ctxChart.clearRect(0, 0, w, h);

        ctxChart.strokeStyle = "rgba(255, 255, 255, 0.1)";
        ctxChart.lineWidth = 1;
        // Draw grid
        for (let i = 40; i < w; i += 40) {
            ctxChart.beginPath();
            ctxChart.moveTo(i, 20);
            ctxChart.lineTo(i, h - 30);
            ctxChart.stroke();
        }
        for (let j = 20; j < h - 30; j += 40) {
            ctxChart.beginPath();
            ctxChart.moveTo(40, j);
            ctxChart.lineTo(w - 20, j);
            ctxChart.stroke();
        }

        ctxChart.fillStyle = "#8fa0c0";
        ctxChart.font = "11px 'Space Grotesk'";
        ctxChart.textAlign = "left";
        ctxChart.fillText("Thickness (nm)", 10, 15);
        ctxChart.fillText("Time (min)", w - 70, h - 10);
    };

    // High Quality Particle & FX Management
    let sparks = [];

    const updateParticles = (calcs) => {
        const w = chamberCanvas.width;
        const h = chamberCanvas.height;

        // Particle generation proportional to Gas Flow Mole (0.2 mol ~ 6.0 mol)
        // Adjust spawn probability dynamically based on currentGasMole
        const spawnProbability = 0.08 + (currentGasMole / 6.0) * 0.55; 

        if (progress < 98 && Math.random() < spawnProbability) {
            particles.push({
                x: 40 + Math.random() * (w - 80),
                y: 10,
                speedY: 1.5 + Math.random() * 2,
                speedX: (Math.random() - 0.5) * 1, // Add gentle thermal dispersion
                radius: currentOxType === "dry" ? 5 : 3.5,
                color: currentOxType === "dry" ? "#00e1ff" : "#00ff88",
                type: currentOxType,
                wiggle: Math.random() * 100
            });
        }

        // Update particle physics
        for (let i = particles.length - 1; i >= 0; i--) {
            let p = particles[i];
            p.y += p.speedY;
            p.x += Math.sin(p.wiggle / 10) * 0.4 + p.speedX; // random walk diffusion
            p.wiggle++;

            // Constrain within chamber walls
            if (p.x < 40) p.x = 40;
            if (p.x > w - 40) p.x = w - 40;

            const waferSurfaceY = h - 80 - (progress / 100) * 35; // Oxide layer grows upward visual
            if (p.y >= waferSurfaceY) {
                // Collision! Create Sparks (releasing chemical reaction energy)
                for (let j = 0; j < 3; j++) {
                    sparks.push({
                        x: p.x,
                        y: waferSurfaceY,
                        vx: (Math.random() - 0.5) * 4,
                        vy: -Math.random() * 3 - 1,
                        alpha: 1.0,
                        color: currentOxType === "dry" ? "#bd00ff" : "#ffaa00"
                    });
                }
                
                // If wet oxidation, release H2 gas byproduct rising up!
                if (currentOxType === "wet" && Math.random() < 0.5) {
                    particles.push({
                        x: p.x,
                        y: waferSurfaceY - 5,
                        speedY: -(1.5 + Math.random() * 2),
                        speedX: (Math.random() - 0.5) * 1.5,
                        radius: 2,
                        color: "rgba(255, 255, 255, 0.4)", // light gas bubble
                        type: "byproduct",
                        wiggle: Math.random() * 100
                    });
                }

                particles.splice(i, 1);
            }
        }

        // Update rising byproducts or sparks
        for (let i = particles.length - 1; i >= 0; i--) {
            let p = particles[i];
            if (p.type === "byproduct") {
                p.y += p.speedY;
                p.x += p.speedX;
                if (p.y < 10) {
                    particles.splice(i, 1);
                }
            }
        }

        for (let i = sparks.length - 1; i >= 0; i--) {
            let s = sparks[i];
            s.x += s.vx;
            s.y += s.vy;
            s.alpha -= 0.04;
            if (s.alpha <= 0) {
                sparks.splice(i, 1);
            }
        }
    };

    const drawChamberRealtime = (calcs) => {
        const w = chamberCanvas.width;
        const h = chamberCanvas.height;
        ctxChamber.clearRect(0, 0, w, h);

        // 1. Ambient chamber heat glow (yellow/red based on temperature)
        const heatGlow = (currentTemp - 800) / 400; // 0 to 1
        const thermalPulse = Math.sin(Date.now() / 200) * 0.01; // thermal shimmer
        ctxChamber.fillStyle = `rgba(255, 50, 0, ${heatGlow * 0.08 + thermalPulse + 0.01})`;
        ctxChamber.fillRect(0, 0, w, h);

        // 2. Draw chamber grid background
        ctxChamber.strokeStyle = "rgba(0, 225, 255, 0.03)";
        ctxChamber.lineWidth = 1;
        for (let x = 0; x < w; x += 30) {
            ctxChamber.beginPath();
            ctxChamber.moveTo(x, 0);
            ctxChamber.lineTo(x, h);
            ctxChamber.stroke();
        }

        // 3. Wafer Base Silicon (with atomic lattice pattern dots)
        ctxChamber.fillStyle = "#1e2533";
        ctxChamber.fillRect(40, h - 80, w - 80, 40);
        ctxChamber.fillStyle = "rgba(0, 225, 255, 0.1)";
        for (let sx = 55; sx < w - 40; sx += 20) {
            for (let sy = h - 70; sy < h - 40; sy += 12) {
                ctxChamber.beginPath();
                ctxChamber.arc(sx, sy, 2, 0, Math.PI * 2);
                ctxChamber.fill();
            }
        }

        // 4. Oxide layer growth (SiO2) - High Quality gradient & texture
        const maxOxideHeight = 45;
        const currentOxideHeight = (progress / 100) * maxOxideHeight * (calcs.finalThicknessValue / 100); 
        
        if (currentOxideHeight > 0) {
            // Shiny metallic oxide layer
            const gradient = ctxChamber.createLinearGradient(0, h - 80 - currentOxideHeight, 0, h - 80);
            gradient.addColorStop(0, "rgba(189, 0, 255, 0.95)"); // Neon Purple top
            gradient.addColorStop(0.3, "rgba(110, 0, 180, 0.85)");
            gradient.addColorStop(1, "rgba(40, 0, 90, 0.9)"); // deep bottom
            
            ctxChamber.fillStyle = gradient;
            ctxChamber.fillRect(40, h - 80 - currentOxideHeight, w - 80, currentOxideHeight);

            // Shimmering boundary top layer (glowing interface where chemical reaction happens)
            ctxChamber.strokeStyle = "rgba(0, 225, 255, 0.8)";
            ctxChamber.lineWidth = 1.5;
            ctxChamber.shadowColor = "rgba(0, 225, 255, 0.5)";
            ctxChamber.shadowBlur = 4;
            ctxChamber.beginPath();
            ctxChamber.moveTo(40, h - 80 - currentOxideHeight);
            ctxChamber.lineTo(w - 40, h - 80 - currentOxideHeight);
            ctxChamber.stroke();
            ctxChamber.shadowBlur = 0; // Reset
        }

        // 5. Draw falling/rising particles
        particles.forEach(p => {
            ctxChamber.fillStyle = p.color;
            ctxChamber.shadowColor = p.color;
            ctxChamber.shadowBlur = p.type === "byproduct" ? 2 : 6;
            ctxChamber.beginPath();
            ctxChamber.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
            ctxChamber.fill();
        });
        ctxChamber.shadowBlur = 0;

        // 6. Draw Chemical reaction sparks
        sparks.forEach(s => {
            ctxChamber.fillStyle = `rgba(${s.color === "#bd00ff" ? "189,0,255" : "255,170,0"}, ${s.alpha})`;
            ctxChamber.beginPath();
            ctxChamber.arc(s.x, s.y, 1.8, 0, Math.PI * 2);
            ctxChamber.fill();
        });

        // Wafer label info overlay
        ctxChamber.fillStyle = "#ffffff";
        ctxChamber.font = "bold 11px 'Space Grotesk'";
        ctxChamber.textAlign = "center";
        ctxChamber.fillText("Si WAFER", w / 2, h - 55);

        if (currentOxideHeight > 2) {
            ctxChamber.fillStyle = "#00ff88";
            ctxChamber.font = "bold 12px 'Space Grotesk'";
            ctxChamber.fillText(`SiO₂ Oxide Layer (~${((progress / 100) * calcs.finalThicknessValue).toFixed(1)} nm)`, w / 2, h - 88 - currentOxideHeight);
        }
    };

    const drawChartRealtime = (calcs) => {
        const w = chartCanvas.width;
        const h = chartCanvas.height;
        ctxChart.clearRect(0, 0, w, h);

        drawChartIdle(); // draw grids

        const paddingLeft = 40;
        const paddingBottom = 30;
        const chartW = w - paddingLeft - 20;
        const chartH = h - paddingBottom - 20;

        // Draw profile path
        if (growthHistory.length > 1) {
            ctxChart.strokeStyle = "#bd00ff";
            ctxChart.lineWidth = 3;
            ctxChart.shadowColor = "rgba(189, 0, 255, 0.4)";
            ctxChart.shadowBlur = 8;
            ctxChart.beginPath();
            
            growthHistory.forEach((pt, index) => {
                const x = paddingLeft + (pt.time / currentTimeLimit) * chartW;
                // Max thick scaled to 120nm max for graphing scale
                const y = h - paddingBottom - (pt.thick / 120) * chartH;
                
                if (index === 0) {
                    ctxChart.moveTo(x, y);
                } else {
                    ctxChart.lineTo(x, y);
                }
            });
            ctxChart.stroke();
            ctxChart.shadowBlur = 0; // Reset
        }
    };

    // -------------------------------------------------------------------------
    // 6. Simulation Core Loop
    // -------------------------------------------------------------------------
    const runSimulation = () => {
        if (isRunning) return;
        isRunning = true;
        progress = 0;
        particles = [];
        growthHistory = [];
        startBtn.disabled = true;
        
        chamberStatus.innerText = "PROCESSING";
        chamberStatus.className = "chamber-status active text-neon";

        const calcs = runChemicalCalculations();

        // Animate loop
        const loop = () => {
            progress += 1;
            
            // Record history
            const currentSimTime = (progress / 100) * currentTimeLimit;
            const currentThick = (progress / 100) * calcs.finalThicknessValue;
            growthHistory.push({ time: currentSimTime, thick: currentThick });

            // Dashboard live update
            t2Si.innerText = `-${(calcs.reactedSi * (progress / 100)).toFixed(2)} mol`;
            t2Gas.innerText = `-${(calcs.reactedGas * (progress / 100)).toFixed(2)} mol`;
            t2Sio.innerText = `+${(calcs.reactedSiO2 * (progress / 100)).toFixed(2)} mol`;

            t3Si.innerText = `${(INITIAL_SI_MOLE - calcs.reactedSi * (progress / 100)).toFixed(2)} mol`;
            t3Gas.innerText = `${(currentGasMole - calcs.reactedGas * (progress / 100)).toFixed(2)} mol`;
            t3Sio.innerText = `${(calcs.reactedSiO2 * (progress / 100)).toFixed(2)} mol`;

            finalThick.innerText = `${currentThick.toFixed(2)} nm`;
            gasEff.innerText = `${(calcs.gasEfficiencyPercent * (progress / 100)).toFixed(1)} %`;
            energyUsed.innerText = `${(calcs.finalEnergyUsed * (progress / 100)).toFixed(2)} kWh`;
            processCost.innerText = `${Math.round(calcs.finalTotalCost * (progress / 100)).toLocaleString()} 원`;

            // Draw visuals
            updateParticles(calcs);
            drawChamberRealtime(calcs);
            drawChartRealtime(calcs);

            if (progress < 100) {
                animationFrameId = requestAnimationFrame(loop);
            } else {
                finalizeSimulation(calcs);
            }
        };

        animationFrameId = requestAnimationFrame(loop);
    };

    const finalizeSimulation = (calcs) => {
        isRunning = false;
        startBtn.disabled = false;
        chamberStatus.innerText = "COMPLETED";
        chamberStatus.className = "chamber-status text-cyan";

        // Display Limiting Reactant Analysis
        reactantCard.className = "result-card";
        if (calcs.limitingReactant === "gas") {
            reactantCard.classList.add("warning");
            resultIcon.innerText = "⚠️";
            resultTitle.innerText = "반응 종료 (한계 반응물: 가스 부족)";
            resultDesc.innerHTML = `가스 주입량(${currentGasMole.toFixed(1)} mol)이 실리콘에 비해 부족합니다. 가스를 모두 소모하였고 실리콘이 <strong>${calcs.finalSi.toFixed(2)} mol</strong> 잔류합니다.`;
        } else if (calcs.limitingReactant === "silicon") {
            reactantCard.classList.add("success");
            resultIcon.innerText = "✅";
            resultTitle.innerText = "반응 종료 (한계 반응물: 실리콘 포화)";
            resultDesc.innerHTML = `실리콘 웨이퍼 표면(${INITIAL_SI_MOLE.toFixed(1)} mol)이 완전히 반응하였습니다. 가스가 과량 주입되어 <strong>${calcs.finalGas.toFixed(2)} mol</strong>의 가스가 잔여 미반응물로 배출됩니다.`;
        } else {
            reactantCard.classList.add("success");
            resultIcon.innerText = "✨";
            resultTitle.innerText = "반응 종료 (화학양론적 균형 완벽)";
            resultDesc.innerText = `웨이퍼의 Si와 주입된 가스의 비율이 완전히 부합되어 양쪽 화학물질이 잔여량 없이 100% 깔끔하게 소모되었습니다.`;
        }

        // Validate Mission
        const mission = missions[currentMissionIdx];
        if (mission.validate(currentOxType, currentGasMole, currentTemp, currentTimeLimit)) {
            missionText.innerHTML = `🎉 <strong>미션 완료 성공!</strong> 훌륭하게 조건을 만족시켰습니다. 다음 미션을 받아 새로운 탐구를 진행하세요!`;
            missionText.style.color = "#00ff88";
        }
    };

    const nextMission = () => {
        currentMissionIdx = (currentMissionIdx + 1) % missions.length;
        missionText.innerHTML = missions[currentMissionIdx].text;
        missionText.style.color = "";
    };

    // -------------------------------------------------------------------------
    // 7. Event Listeners
    // -------------------------------------------------------------------------
    dryOxRadio.addEventListener("change", updateInputs);
    wetOxRadio.addEventListener("change", updateInputs);
    gasMoleSlider.addEventListener("input", updateInputs);
    tempSlider.addEventListener("input", updateInputs);
    timeSlider.addEventListener("input", updateInputs);

    startBtn.addEventListener("click", runSimulation);
    resetBtn.addEventListener("click", () => {
        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        isRunning = false;
        startBtn.disabled = false;
        resetMetricsAndDashboard();
    });

    theoryBtn.addEventListener("click", () => theoryModal.classList.add("open"));
    closeTheoryBtn.addEventListener("click", () => theoryModal.classList.remove("open"));
    theoryModal.addEventListener("click", (e) => {
        if (e.target === theoryModal) theoryModal.classList.remove("open");
    });

    // Parameter Info Tips triggers
    helpBtns.forEach(btn => {
        btn.addEventListener("click", (e) => {
            e.preventDefault();
            const type = btn.getAttribute("data-tip");
            const content = tipContents[type];
            if (content) {
                tipModalTitle.innerText = content.title;
                tipModalBody.innerHTML = content.body;
                tipModal.classList.add("open");
            }
        });
    });

    closeTipBtn.addEventListener("click", () => tipModal.classList.remove("open"));
    tipModal.addEventListener("click", (e) => {
        if (e.target === tipModal) tipModal.classList.remove("open");
    });

    nextMissionBtn.addEventListener("click", nextMission);

    window.addEventListener("resize", resizeCanvases);

    // Initial Trigger
    updateInputs();
    resizeCanvases();
});
