// --- 게임 상태 데이터 ---
const gameState = {
    gold: 0,
    lifetimeGold: 0,
    level: 1,
    soldCount: 0,
    isOpen: false,
    infiniteMode: false,
    
    // 식재료 재고 (생닭은 10개로 시작, 기본 튀김가루/오일은 무제한)
    ingredients: {
        chicken: Infinity,
        flour: {
            basic: Infinity,
            crispy: 0,
            rice: 0
        },
        oil: {
            soy: Infinity,
            canola: 0,
            olive: 0
        },
        // 소스 믹싱 원재료들
        mats: {
            gogi: 0,
            ganjang: 0,
            garlic: 0,
            honey: 0,
            chili: 0,
            sugar: 0,
            syrup: 0,
            butter: 0
        }
    },
    
    // 완제품 소스 재고 및 해금 여부
    sauces: {
        yang: 0,
        soy: 0,
        honey: 0
    },
    unlockedSauces: {
        yang: false,
        soy: false,
        honey: false
    },
    
    // 판매용 치킨 재고
    chickenStock: {
        fried: 0,
        sauce: 0,
        soy: 0,
        honey: 0
    },
    
    // 튀김기 정보
    fryers: {
        1: { active: true, frying: false, progress: 0, timer: null, duration: 8000, chickenType: 'fried', flour: 'basic', oil: 'soy' },
        2: { active: false, frying: false, progress: 0, timer: null, duration: 8000, chickenType: 'fried', flour: 'basic', oil: 'soy' },
        3: { active: false, frying: false, progress: 0, timer: null, duration: 8000, chickenType: 'fried', flour: 'basic', oil: 'soy' }
    },
    
    // 업그레이드 단계
    upgrades: {
        speed: 0,     // 튀김 속도 (최대 5레벨)
        package: 0,   // 포장 상자 (치킨 개당 단가 증가, 최대 5레벨)
        shipping: 0   // 물류 계약 (재료 단가 할인, 최대 5레벨)
    },
    
    // 고용된 직원
    staff: {
        chef: false,  // 자동 조리
        rider: false  // 자동 서빙
    },
    
    // 접수된 주문 목록
    orders: [],
    orderIdCounter: 1,
    
    // 세계 랭킹 가상 라이벌 목록
    leaderboard: [
        { name: "골든 KFC (커널샌더스)", brand: "KFC", score: 65000, isPlayer: false },
        { name: "맥도닭 (치킨박사)", brand: "맥도닭", score: 48000, isPlayer: false },
        { name: "황올제국 (윤회장)", brand: "BBQ", score: 36000, isPlayer: false },
        { name: "네네치킨 (유느님)", brand: "네네치킨", score: 25000, isPlayer: false },
        { name: "교촌명인 (교촌왕)", brand: "교촌치킨", score: 18000, isPlayer: false },
        { name: "굽네치킨 (오븐의신)", brand: "굽네치킨", score: 12000, isPlayer: false },
        { name: "처갓집할머니 (양념의달인)", brand: "처갓집", score: 8000, isPlayer: false },
        { name: "멕시카나 (신호등치킨)", brand: "멕시카나", score: 5000, isPlayer: false },
        { name: "동네 시장 통닭 (박사장)", brand: "시장통닭", score: 3000, isPlayer: false },
        { name: "치킨나라 피자공주 (이대리)", brand: "치나피공", score: 1500, isPlayer: false },
        { name: "나의 매장", brand: "치킨스타", score: 0, isPlayer: true }
    ]
};

// --- 상수 정의 ---
const CHICKEN_BASE_PRICE = {
    fried: 100,
    sauce: 180,
    soy: 210,
    honey: 260
};

const FLOUR_MULT = {
    basic: 1.0,
    crispy: 1.25,
    rice: 1.5
};

const OIL_MULT = {
    soy: 1.0,
    canola: 1.15,
    olive: 1.4
};

// 패널티 상수
const PENALTY_TIMEOUT = 100;   // 주문 시간 초과 기본 패널티
const PENALTY_REJECT = 400;    // 주문 거부 기본 패널티
const PENALTY_CAP = 10000;     // 패널티 최대치 (아무리 레벨이 높아도 최대 -10,000G)

// 레벨 기반 패널티 계산 (레벨당 10% 가산, 최대 10,000G)
function calculatePenalty(basePenalty) {
    const levelMult = 1 + (gameState.level * 0.10);
    return Math.min(PENALTY_CAP, Math.round(basePenalty * levelMult));
}

// --- 게임 엔진 및 상태 로직 ---

// 1. 레벨 계산 공식 (비선형 구조)
function calculateLevel(lifetimeGold) {
    if (lifetimeGold < 10000) {
        // 10레벨까지는 1,000G당 1레벨
        return Math.floor(lifetimeGold / 1000) + 1;
    }
    
    // 10레벨 이후의 비선형 구간
    // 10레벨: 9,000G 누적
    const thresholds = [
        9000,   // lv 10
        11000,  // lv 11 (+2000)
        13500,  // lv 12 (+2500)
        16500,  // lv 13 (+3000)
        20000,  // lv 14 (+3500)
        24000,  // lv 15 (+4000)
        29000,  // lv 16 (+5000)
        35000,  // lv 17 (+6000)
        42000,  // lv 18 (+7000)
        50000,  // lv 19 (+8000)
        60000   // lv 20 (+10000) -> 엔딩 트리거
    ];
    
    for (let i = thresholds.length - 1; i >= 0; i--) {
        if (lifetimeGold >= thresholds[i]) {
            const currentLv = 10 + i;
            if (currentLv >= 20) {
                // 20레벨 이후 무한 레벨업 공식 (10,000G당 1레벨)
                return 20 + Math.floor((lifetimeGold - 60000) / 10000);
            }
            return currentLv;
        }
    }
    return 1;
}

// 2. 골드 추가 및 렙업 체크
function addGold(amount) {
    if (amount <= 0) return;
    
    // 레벨에 비례한 추가 수익 버프 적용 (레벨당 +2% 가산)
    const levelBuff = 1 + (gameState.level * 0.02);
    // 10레벨 달성 시 프랜차이즈 보너스 1.5배 버프 적용
    const franchiseBuff = (gameState.level >= 10) ? 1.5 : 1.0;
    
    const finalAmount = Math.round(amount * levelBuff * franchiseBuff);
    
    gameState.gold += finalAmount;
    gameState.lifetimeGold += finalAmount;
    
    updateHeaderDisplay();
    checkLevelUp();
    updateLeaderboard();
    saveGame();
}

// 3. 골드 차감 패널티 (최저 0골드)
function deductGold(amount) {
    gameState.gold = Math.max(0, gameState.gold - amount);
    updateHeaderDisplay();
    saveGame();
}

// 4. 레벨업 체크 및 보상 해금
function checkLevelUp() {
    const nextLevel = calculateLevel(gameState.lifetimeGold);
    if (nextLevel > gameState.level) {
        gameState.level = nextLevel;
        showLevelUpToast(gameState.level);
        
        // 레벨업 시 탭/재료 해금 적용
        checkRoomUnlocks();
        updateMarketCards();
        updateSauceLabState();
        
        // 레벨 20 달성 시 시네마틱 엔딩 트리거 (최초 1회)
        if (gameState.level >= 20 && !gameState.infiniteMode) {
            triggerEnding();
        }
        
        saveGame();
    }
}

// 5. 방 및 내비게이션 버튼 해금 체크
function checkRoomUnlocks() {
    const navs = [
        { id: 'nav-shop', limit: 100 },
        { id: 'nav-upgrades', limit: 500 },
        { id: 'nav-staff', limit: 1500 }
    ];
    
    navs.forEach(nav => {
        const btn = document.getElementById(nav.id);
        if (gameState.lifetimeGold >= nav.limit) {
            btn.classList.remove('locked');
            const badge = btn.querySelector('.lock-badge');
            if (badge) badge.style.display = 'none';
        } else {
            btn.classList.add('locked');
        }
    });
}

// 6. 상점 아이템 구매 활성화 레벨 체크
function updateMarketCards() {
    document.querySelectorAll('.market-card.locked-item').forEach(card => {
        const reqLvl = parseInt(card.getAttribute('data-level'));
        const buyBtn = card.querySelector('.btn-buy');
        if (gameState.level >= reqLvl) {
            card.classList.remove('locked-item');
            const badge = card.querySelector('.lvl-badge');
            if (badge) badge.style.display = 'none';
            buyBtn.disabled = false;
        } else {
            card.classList.add('locked-item');
            buyBtn.disabled = true;
        }
    });
}

// 7. 양념 제작소 해금 상태 제어
function updateSauceLabState() {
    const sauceLab = document.getElementById('sauceCraftCard');
    const lockOverlay = document.getElementById('sauceLabLock');
    
    if (gameState.level >= 3) {
        sauceLab.classList.remove('locked');
        if (lockOverlay) lockOverlay.style.display = 'none';
    } else {
        sauceLab.classList.add('locked');
        if (lockOverlay) lockOverlay.style.display = 'flex';
    }
    
    // 소스 해금 라디오버튼 제어
    const radioYang = document.getElementById('lbl-sauce-yang');
    const radioSoy = document.getElementById('lbl-sauce-soy');
    const radioHoney = document.getElementById('lbl-sauce-honey');
    
    if (gameState.unlockedSauces.yang) {
        radioYang.classList.remove('locked-sauce');
        radioYang.querySelector('input').disabled = false;
        document.getElementById('stock-sauce').classList.remove('locked');
    }
    if (gameState.unlockedSauces.soy) {
        radioSoy.classList.remove('locked-sauce');
        radioSoy.querySelector('input').disabled = false;
        document.getElementById('stock-soy').classList.remove('locked');
    }
    if (gameState.unlockedSauces.honey) {
        radioHoney.classList.remove('locked-sauce');
        radioHoney.querySelector('input').disabled = false;
        document.getElementById('stock-honey').classList.remove('locked');
    }
}

// --- 주방 및 요리 핵심 기능 ---

// 1. 튀김기 조리 시작
function startFrying(fryerId) {
    const fryer = gameState.fryers[fryerId];
    if (!fryer || fryer.frying) return;
    
    // 생닭은 무제한 제공 (체크 불필요)
    
    // 선택한 튀김가루 및 오일
    const selectedFlour = document.getElementById('selFlour').value;
    const selectedOil = document.getElementById('selOil').value;
    
    // 소스 바르기 선택값
    const selectedSauce = document.querySelector('input[name="cookSauce"]:checked').value;
    
    // 튀김가루 재고 체크 (기본 밀가루는 무한)
    if (selectedFlour !== 'basic' && gameState.ingredients.flour[selectedFlour] < 1) {
        alert("선택하신 튀김가루 재고가 부족합니다!");
        return;
    }
    
    // 오일 재고 체크 (대두유는 무한)
    if (selectedOil !== 'soy' && gameState.ingredients.oil[selectedOil] < 1) {
        alert("선택하신 식용유 재고가 부족합니다!");
        return;
    }
    
    // 소스 재고 체크
    if (selectedSauce !== 'none' && gameState.sauces[selectedSauce] < 1) {
        alert("선택하신 특제 소스 재고가 부족합니다! 제작소에서 먼저 소스를 제작해 주세요.");
        return;
    }
    
    // --- 재료 차감 (생닭은 무제한이므로 차감 불필요) ---
    if (selectedFlour !== 'basic') gameState.ingredients.flour[selectedFlour] -= 1;
    if (selectedOil !== 'soy') gameState.ingredients.oil[selectedOil] -= 1;
    if (selectedSauce !== 'none') gameState.sauces[selectedSauce] -= 1;
    
    // 튀김기 상태 설정
    fryer.frying = true;
    fryer.progress = 0;
    fryer.chickenType = selectedSauce === 'none' ? 'fried' : selectedSauce;
    fryer.flour = selectedFlour;
    fryer.oil = selectedOil;
    
    // 쾌속 튀김 모터 업그레이드 반영 (단계당 15% 시간 단축)
    const baseDuration = 8000;
    const speedMult = Math.max(0.25, 1 - (gameState.upgrades.speed * 0.15));
    fryer.duration = baseDuration * speedMult;
    
    // UI 업데이트
    const slotEl = document.getElementById(`fryer-${fryerId}`);
    slotEl.classList.add('frying');
    slotEl.querySelector('.fryer-status-lbl').innerText = "튀기는 중...";
    const startBtn = slotEl.querySelector('.btn-fry');
    if (startBtn) startBtn.disabled = true;
    
    updateKitchenDisplays();
    
    // 진행도 시작
    const intervalMs = 100;
    const step = (intervalMs / fryer.duration) * 100;
    
    fryer.timer = setInterval(() => {
        fryer.progress += step;
        if (fryer.progress >= 100) {
            clearInterval(fryer.timer);
            completeFrying(fryerId);
        } else {
            const bar = document.getElementById(`fryer-${fryerId}-bar`);
            if (bar) bar.style.width = `${fryer.progress}%`;
        }
    }, intervalMs);
}

// 2. 조리 완료
function completeFrying(fryerId) {
    const fryer = gameState.fryers[fryerId];
    if (!fryer) return;
    
    // 치킨 완제품 종류 매핑 및 재고 가산
    const type = fryer.chickenType; // 'fried', 'yang' -> 'sauce', 'soy', 'honey'
    let key = 'fried';
    if (type === 'yang') key = 'sauce';
    else if (type === 'soy') key = 'soy';
    else if (type === 'honey') key = 'honey';
    
    // 가루 및 오일 등급에 따라 맛을 강화하여 단가 보너스를 누적시키기 위한 메타데이터 저장 (단순화하여 완제품 재고 가산)
    gameState.chickenStock[key] += 1;
    
    // 상태 리셋
    fryer.frying = false;
    fryer.progress = 0;
    
    // UI 복구
    const slotEl = document.getElementById(`fryer-${fryerId}`);
    slotEl.classList.remove('frying');
    slotEl.querySelector('.fryer-status-lbl').innerText = "대기 중";
    const bar = document.getElementById(`fryer-${fryerId}-bar`);
    if (bar) bar.style.width = `0%`;
    const startBtn = slotEl.querySelector('.btn-fry');
    if (startBtn) startBtn.disabled = false;
    
    updateInventoryDisplay();
    saveGame();
    
    // 자동화 직원 라이더가 대기 중이면 바로 서빙
    if (gameState.staff.rider) {
        autoServeOrders();
    }
}

// --- 양념 제작소 (믹싱) 로직 ---
function mixSauce() {
    if (gameState.level < 3) return;
    
    const inputGogi = document.getElementById('num-gogi');
    const inputGanjang = document.getElementById('num-ganjang');
    const inputGarlic = document.getElementById('num-garlic');
    const inputHoney = document.getElementById('num-honey');
    const inputChili = document.getElementById('num-chili');
    const inputSugar = document.getElementById('num-sugar');
    const inputSyrup = document.getElementById('num-syrup');
    const inputButter = document.getElementById('num-butter');
    
    const valGogi = parseInt(inputGogi.value) || 0;
    const valGanjang = parseInt(inputGanjang.value) || 0;
    const valGarlic = parseInt(inputGarlic.value) || 0;
    const valHoney = parseInt(inputHoney.value) || 0;
    const valChili = parseInt(inputChili.value) || 0;
    const valSugar = parseInt(inputSugar.value) || 0;
    const valSyrup = parseInt(inputSyrup.value) || 0;
    const valButter = parseInt(inputButter.value) || 0;
    
    // 입력 원재료 재고 검증
    const checkStock = (key, val) => gameState.ingredients.mats[key] >= val;
    if (!checkStock('gogi', valGogi) || !checkStock('ganjang', valGanjang) || !checkStock('garlic', valGarlic) ||
        !checkStock('honey', valHoney) || !checkStock('chili', valChili) || !checkStock('sugar', valSugar) ||
        !checkStock('syrup', valSyrup) || !checkStock('butter', valButter)) {
        alert("제작하려는 분량보다 원재료 재고가 부족합니다!");
        return;
    }
    
    // 믹서 회전 애니메이션 연출
    const mixer = document.getElementById('vatMixer');
    mixer.classList.add('mixing');
    const mixBtn = document.getElementById('btnMixSauce');
    mixBtn.disabled = true;
    
    setTimeout(() => {
        mixer.classList.remove('mixing');
        mixBtn.disabled = false;
        
        let success = false;
        let sauceType = '';
        let sauceName = '';
        
        // 배합 공식 판단
        // A. 전통 양념 소스: 고추장 1 + 마늘 1 + 물엿 1 + 설탕 1
        if (valGogi === 1 && valGarlic === 1 && valSyrup === 1 && valSugar === 1 &&
            valGanjang === 0 && valHoney === 0 && valChili === 0 && valButter === 0) {
            success = true;
            sauceType = 'yang';
            sauceName = '전통 양념 소스';
        }
        // B. 마늘 간장 소스: 간장 1 + 마늘 1 + 꿀 1
        else if (valGanjang === 1 && valGarlic === 1 && valHoney === 1 &&
                 valGogi === 0 && valChili === 0 && valSugar === 0 && valSyrup === 0 && valButter === 0) {
            success = true;
            sauceType = 'soy';
            sauceName = '마늘 간장 소스';
        }
        // C. 허니버터 시즈닝: 버터 1 + 꿀 1 + 설탕 1
        else if (valButter === 1 && valHoney === 1 && valSugar === 1 &&
                 valGogi === 0 && valGanjang === 0 && valGarlic === 0 && valChili === 0 && valSyrup === 0) {
            success = true;
            sauceType = 'honey';
            sauceName = '허니버터 시즈닝';
        }
        
        if (success) {
            // 재료 소모
            gameState.ingredients.mats.gogi -= valGogi;
            gameState.ingredients.mats.ganjang -= valGanjang;
            gameState.ingredients.mats.garlic -= valGarlic;
            gameState.ingredients.mats.honey -= valHoney;
            gameState.ingredients.mats.chili -= valChili;
            gameState.ingredients.mats.sugar -= valSugar;
            gameState.ingredients.mats.syrup -= valSyrup;
            gameState.ingredients.mats.butter -= valButter;
            
            // 소스 재고 증설
            gameState.sauces[sauceType] += 1;
            
            // 최초 배합 시 레시피 해금
            if (!gameState.unlockedSauces[sauceType]) {
                gameState.unlockedSauces[sauceType] = true;
                alert(`✨ 성공! 새로운 소스 [${sauceName}] 레시피를 발견했습니다! 치킨 메뉴로 튀길 수 있습니다.`);
            } else {
                alert(`🧪 [${sauceName}] 1병이 완성되었습니다.`);
            }
            
            // 입력값 리셋
            inputGogi.value = 0;
            inputGanjang.value = 0;
            inputGarlic.value = 0;
            inputHoney.value = 0;
            inputChili.value = 0;
            inputSugar.value = 0;
            inputSyrup.value = 0;
            inputButter.value = 0;
            
        } else {
            // 실패 시 원재료를 무작위로 일부만 날리는 패널티
            alert("❌ 믹싱 실패! 비율이 맞지 않아 이상한 시럽이 만들어졌습니다. (재료는 소모되지 않았습니다.)");
        }
        
        updateKitchenDisplays();
        updateSauceLabState();
        saveGame();
    }, 1500);
}

// --- 영업 및 주문 시스템 ---

// 1. 영업 시작/종료 토글
function toggleShopOpen(open) {
    gameState.isOpen = open;
    const sign = document.getElementById('shopSign');
    
    if (open) {
        sign.innerText = "영업 중";
        sign.className = "shop-sign open";
        // 즉시 손님 대기 타이머 시동
        startOrderLoop();
    } else {
        sign.innerText = "영업 종료";
        sign.className = "shop-sign closed";
        // 주문 보드 청소 (기존 주문 타이머 일시정지 또는 소멸)
        clearActiveOrders();
    }
}

// 2. 주문 루프 가동
let orderTimerId = null;
function startOrderLoop() {
    if (orderTimerId) clearTimeout(orderTimerId);
    if (!gameState.isOpen) return;
    
    // 5레벨 도달 시 배달 플랫폼 제휴로 주문 생성 주기 단축 (기본 10~18초 -> 5~9초)
    const baseMin = gameState.level >= 5 ? 5000 : 10000;
    const baseMax = gameState.level >= 5 ? 9000 : 18000;
    const nextInterval = baseMin + Math.random() * (baseMax - baseMin);
    
    orderTimerId = setTimeout(() => {
        if (gameState.isOpen) {
            generateOrder();
            startOrderLoop();
        }
    }, nextInterval);
}

// 3. 무작위 주문 생성
function generateOrder() {
    // 최대 주문 한도 체크 (평판/레벨 비례 최대 주문 슬롯수 4~8개)
    const maxSlots = Math.min(8, 4 + Math.floor(gameState.level / 4));
    if (gameState.orders.length >= maxSlots) return;
    
    const id = gameState.orderIdCounter++;
    
    // 무작위 치킨 종류 선정 (사용자가 해금한 소스 범위 내)
    const availableTypes = ['fried'];
    if (gameState.unlockedSauces.yang) availableTypes.push('sauce');
    if (gameState.unlockedSauces.soy) availableTypes.push('soy');
    if (gameState.unlockedSauces.honey) availableTypes.push('honey');
    
    const chickenType = availableTypes[Math.floor(Math.random() * availableTypes.length)];
    
    // 5레벨 이상일 경우 40% 확률로 특수 배달 플랫폼 주문 생성
    const isDelivery = (gameState.level >= 5 && Math.random() < 0.4);
    
    // 대기 타이머 설정 (기본 180초, 특수배달은 90초)
    const maxTime = isDelivery ? 90 : 180;
    
    // 7레벨 이상일 경우 30% 확률로 사이드 메뉴(감자튀김/치즈볼) 덤 추가 주문
    const hasSide = (gameState.level >= 7 && Math.random() < 0.35);
    
    // 기본 단가 설계
    let baseReward = CHICKEN_BASE_PRICE[chickenType];
    if (isDelivery) baseReward = Math.round(baseReward * 1.5); // 배달 수당 추가
    if (hasSide) baseReward += 50; // 사이드 가격 추가
    
    // 가루 및 오일 등급에 따른 기대단가 반영 (주문 영수증은 서빙 시점에 튀김 품질을 동적으로 체크하거나 기본 기대치를 보장)
    // 여기서는 기본 튀김 단가를 보장하며, 플레이어 등급과 고급 상자 혜택을 계산에 포함
    const order = {
        id,
        isDelivery,
        chickenType,
        sideOrdered: hasSide,
        reward: baseReward,
        timeRemaining: maxTime,
        maxTime
    };
    
    gameState.orders.push(order);
    renderOrders();
    
    // 배달 자동 서빙 즉시 체크
    if (gameState.staff.rider) {
        autoServeOrders();
    }
}

// 4. 주문 타이머 스레드 가동 (매 1초마다)
setInterval(() => {
    if (!gameState.isOpen) return;
    
    let hasChanges = false;
    const expiredIds = [];
    
    gameState.orders.forEach(order => {
        order.timeRemaining--;
        if (order.timeRemaining <= 0) {
            expiredIds.push(order.id);
        } else {
            hasChanges = true;
        }
    });
    
    // 패널티 처리 (대기 초과 시 레벨 비례 패널티 차감)
    expiredIds.forEach(id => {
        const penalty = calculatePenalty(PENALTY_TIMEOUT);
        deductGold(penalty);
        gameState.orders = gameState.orders.filter(o => o.id !== id);
        hasChanges = true;
        showPenaltyToast(`주문 시간 초과! -${penalty}G`);
    });
    
    if (hasChanges || expiredIds.length > 0) {
        renderOrders();
    }
}, 1000);

// 5. 주문 수동 서빙
function serveOrder(orderId) {
    const order = gameState.orders.find(o => o.id === orderId);
    if (!order) return;
    
    // 치킨 보유량 체크
    const type = order.chickenType; // 'fried', 'sauce', 'soy', 'honey'
    if (gameState.chickenStock[type] < 1) {
        alert("주문에 필요한 치킨 재고가 없습니다! 주방에서 먼저 튀겨주세요.");
        return;
    }
    
    // 차감 및 골드 보상
    gameState.chickenStock[type] -= 1;
    gameState.soldCount += 1;
    
    // 업그레이드 상자 보너스 반영 (+10G * 포장상자 레벨)
    const packageBonus = gameState.upgrades.package * 10;
    const finalReward = order.reward + packageBonus;
    
    addGold(finalReward);
    
    // 주문 삭제
    gameState.orders = gameState.orders.filter(o => o.id !== orderId);
    renderOrders();
    updateInventoryDisplay();
}

// 6. 주문 거부 (레벨 비례 패널티 차감)
function rejectOrder(orderId) {
    const penalty = calculatePenalty(PENALTY_REJECT);
    deductGold(penalty);
    gameState.orders = gameState.orders.filter(o => o.id !== orderId);
    renderOrders();
    showPenaltyToast(`주문 거부! -${penalty}G`);
}

// 7. 자동 배달원 서빙 로직
function autoServeOrders() {
    if (!gameState.staff.rider || gameState.orders.length === 0) return;
    
    gameState.orders.forEach(order => {
        const type = order.chickenType;
        if (gameState.chickenStock[type] >= 1) {
            // 즉시 서빙 진행
            gameState.chickenStock[type] -= 1;
            gameState.soldCount += 1;
            
            const packageBonus = gameState.upgrades.package * 10;
            const finalReward = order.reward + packageBonus;
            
            addGold(finalReward);
            
            // 삭제 처리
            gameState.orders = gameState.orders.filter(o => o.id !== order.id);
            // 영수증 카드가 지워질 때 부드러운 스케일 모션 부여
            setTimeout(() => {
                renderOrders();
                updateInventoryDisplay();
            }, 100);
        }
    });
}

// 8. 자동 주방 알바 조리 로직 (1.5초 주기)
setInterval(() => {
    if (!gameState.staff.chef || !gameState.isOpen) return;
    
    // 비어있는 액티브 튀김기 탐색
    for (let id in gameState.fryers) {
        const fryer = gameState.fryers[id];
        if (fryer.active && !fryer.frying) {
            // 재료(닭)가 충분하면 후라이드 치킨 자동 조리 시작
            if (true) {
                // 주방 알바는 편의상 100% 기본 가루, 대두유로 후라이드만 조리 (생닭 무제한)
                fryer.frying = true;
                fryer.progress = 0;
                fryer.chickenType = 'fried';
                fryer.flour = 'basic';
                fryer.oil = 'soy';
                
                const baseDuration = 8000;
                const speedMult = Math.max(0.25, 1 - (gameState.upgrades.speed * 0.15));
                fryer.duration = baseDuration * speedMult;
                
                const slotEl = document.getElementById(`fryer-${id}`);
                slotEl.classList.add('frying');
                slotEl.querySelector('.fryer-status-lbl').innerText = "튀기는 중 (알바)...";
                const startBtn = slotEl.querySelector('.btn-fry');
                if (startBtn) startBtn.disabled = true;
                
                updateKitchenDisplays();
                
                const intervalMs = 100;
                const step = (intervalMs / fryer.duration) * 100;
                
                fryer.timer = setInterval(() => {
                    fryer.progress += step;
                    if (fryer.progress >= 100) {
                        clearInterval(fryer.timer);
                        completeFrying(id);
                    } else {
                        const bar = document.getElementById(`fryer-${id}-bar`);
                        if (bar) bar.style.width = `${fryer.progress}%`;
                    }
                }, intervalMs);
                
                break; // 한번에 여러 개가 돌지 않게 한 프레임에 하나씩 시동
            }
        }
    }
}, 1500);

// 9. 영업 중단 시 주문 초기화
function clearActiveOrders() {
    gameState.orders = [];
    renderOrders();
}

// --- UI 렌더링 함수 ---

// 1. 헤더 자산 렌더링
function updateHeaderDisplay() {
    document.getElementById('lblLevel').innerText = gameState.level;
    document.getElementById('lblGold').innerText = `${gameState.gold.toLocaleString()}G`;
    document.getElementById('lblLifetimeGold').innerText = `${gameState.lifetimeGold.toLocaleString()}G`;
    document.getElementById('lblSold').innerText = gameState.soldCount;
}

// 2. 영수증 렌더링
function renderOrders() {
    const grid = document.getElementById('receiptsGrid');
    if (!grid) return;
    
    if (gameState.orders.length === 0) {
        grid.innerHTML = '<div class="receipt-placeholder">영업이 시작되면 여기에 손님들의 주문서가 영수증 형태로 출력됩니다.</div>';
        return;
    }
    
    grid.innerHTML = '';
    gameState.orders.forEach(order => {
        const card = document.createElement('div');
        card.classList.add('receipt-card');
        if (order.isDelivery) card.classList.add('special-delivery');
        
        // 치킨 한글 변환
        let nameKr = '후라이드 치킨';
        if (order.chickenType === 'sauce') nameKr = '전통 양념치킨';
        else if (order.chickenType === 'soy') nameKr = '마늘 간장치킨';
        else if (order.chickenType === 'honey') nameKr = '허니버터 치킨';
        
        if (order.sideOrdered) nameKr += ' + 감자&치즈볼 세트';
        
        // 타이머 비율 계산
        const pct = (order.timeRemaining / order.maxTime) * 100;
        
        // 타이머 바 색상
        let barColor = '#22c55e';
        if (pct < 30) barColor = '#ef4444';
        else if (pct < 60) barColor = '#eab308';
        
        card.innerHTML = `
            <div class="receipt-header">
                <span>ORDER #${order.id}</span>
                ${order.isDelivery ? '<span class="delivery-badge">배달 특급</span>' : '<span>홀 주문</span>'}
            </div>
            <div class="receipt-body">
                <div class="receipt-item">${nameKr} x 1</div>
                <div class="receipt-reward">지급: +${order.reward}G</div>
            </div>
            <div class="receipt-timer-area">
                <div class="receipt-timer-lbl">
                    <span>대기 시간</span>
                    <span>${order.timeRemaining}초</span>
                </div>
                <div class="receipt-progress">
                    <div class="receipt-timer-bar" style="width: ${pct}%; background-color: ${barColor};"></div>
                </div>
            </div>
            <div class="receipt-actions">
                <button class="btn btn-serve" onclick="serveOrder(${order.id})">서빙</button>
                <button class="btn btn-reject" onclick="rejectOrder(${order.id})">거부 (-${calculatePenalty(PENALTY_REJECT)}G)</button>
            </div>
        `;
        
        // 서빙 활성화/비활성화 버튼 체크 (치킨이 재고에 없으면 비활성)
        const btnServe = card.querySelector('.btn-serve');
        if (gameState.chickenStock[order.chickenType] < 1) {
            btnServe.disabled = true;
        }
        
        grid.appendChild(card);
    });
}

// 3. 주방 탭 내부의 수량 표기 동기화
function updateKitchenDisplays() {
    document.getElementById('sum-chicken').innerText = '무제한';
    
    // 밀가루 요약
    const selectedFlour = document.getElementById('selFlour').value;
    const flourNames = { basic: '일반 밀가루(무제한)', crispy: '크리스피 가루', rice: '건강 쌀가루' };
    const flourQty = gameState.ingredients.flour[selectedFlour];
    const qtyTxt = selectedFlour === 'basic' ? '' : ` (보유: ${flourQty}회)`;
    document.getElementById('sum-flour').innerText = flourNames[selectedFlour] + qtyTxt;
    
    // 오일 요약
    const selectedOil = document.getElementById('selOil').value;
    const oilNames = { soy: '대두유(무제한)', canola: '카놀라유', olive: '올리브유' };
    const oilQty = gameState.ingredients.oil[selectedOil];
    const oilQtyTxt = selectedOil === 'soy' ? '' : ` (보유: ${oilQty}회)`;
    document.getElementById('sum-oil').innerText = oilNames[selectedOil] + oilQtyTxt;
    
    // 소스 요약
    const totalSauces = gameState.sauces.yang + gameState.sauces.soy + gameState.sauces.honey;
    document.getElementById('sum-sauces-count').innerText = totalSauces;
    
    // 주방 라디오버튼 수량 표기
    document.getElementById('lbl-sauce-yang').innerHTML = `<input type="radio" name="cookSauce" value="yang" ${gameState.unlockedSauces.yang ? '' : 'disabled'}> 양념 소스 (${gameState.sauces.yang}병)`;
    document.getElementById('lbl-sauce-soy').innerHTML = `<input type="radio" name="cookSauce" value="soy" ${gameState.unlockedSauces.soy ? '' : 'disabled'}> 간장 소스 (${gameState.sauces.soy}병)`;
    document.getElementById('lbl-sauce-honey').innerHTML = `<input type="radio" name="cookSauce" value="honey" ${gameState.unlockedSauces.honey ? '' : 'disabled'}> 허니버터 (${gameState.sauces.honey}병)`;
    
    // 양념 소스 원재료 수량
    const mats = gameState.ingredients.mats;
    document.getElementById('max-gogi').innerText = `보유: ${mats.gogi}`;
    document.getElementById('max-ganjang').innerText = `보유: ${mats.ganjang}`;
    document.getElementById('max-garlic').innerText = `보유: ${mats.garlic}`;
    document.getElementById('max-honey').innerText = `보유: ${mats.honey}`;
    document.getElementById('max-chili').innerText = `보유: ${mats.chili}`;
    document.getElementById('max-sugar').innerText = `보유: ${mats.sugar}`;
    document.getElementById('max-syrup').innerText = `보유: ${mats.syrup}`;
    document.getElementById('max-butter').innerText = `보유: ${mats.butter}`;
}

// 4. 요리 보관대(치킨 재고) 동기화
function updateInventoryDisplay() {
    document.getElementById('qty-fried').innerText = gameState.chickenStock.fried;
    document.getElementById('qty-sauce').innerText = gameState.chickenStock.sauce;
    document.getElementById('qty-soy').innerText = gameState.chickenStock.soy;
    document.getElementById('qty-honey').innerText = gameState.chickenStock.honey;
}

// 5. 튀김기 UI 전체 리렌더링 (해금 상태)
function renderFryers() {
    for (let id = 1; id <= 3; id++) {
        const slot = gameState.fryers[id];
        const slotEl = document.getElementById(`fryer-${id}`);
        
        if (slot.active) {
            slotEl.className = "fryer-slot active" + (slot.frying ? " frying" : "");
            
            // 기존 락 오버레이 소멸
            const overlay = slotEl.querySelector('.lock-overlay');
            if (overlay) overlay.remove();
            
            // 조리 영역 마크업 보장
            if (!slotEl.querySelector('.fryer-header')) {
                slotEl.innerHTML = `
                    <div class="fryer-header">
                        <span class="fryer-name">${id}호 튀김기</span>
                        <span class="fryer-status-lbl">대기 중</span>
                    </div>
                    <div class="fryer-visual">
                        <div class="oil-bubble"></div>
                        <span class="fry-emoji font-large">🍗</span>
                    </div>
                    <div class="fryer-progress">
                        <div class="progress-bar" id="fryer-${id}-bar"></div>
                    </div>
                    <div class="fryer-actions">
                        <button class="btn btn-primary btn-fry" data-fryer-id="${id}">후라이드 튀기기</button>
                    </div>
                `;
                // 이벤트 위임 바인딩
                slotEl.querySelector('.btn-fry').addEventListener('click', () => startFrying(id));
            }
        } else {
            slotEl.className = "fryer-slot locked";
            const cost = slotEl.getAttribute('data-unlock-cost');
            slotEl.innerHTML = `
                <div class="lock-overlay">
                    <span>🔒 ${id}호 튀김기</span>
                    <small>잠금 해제: ${cost}G</small>
                    <button class="btn btn-unlock-fryer" data-fryer-id="${id}">해금</button>
                </div>
            `;
            slotEl.querySelector('.btn-unlock-fryer').addEventListener('click', () => unlockFryer(id, parseInt(cost)));
        }
    }
}

// 6. 업그레이드 UI 상태 동기화
function updateUpgradeDisplays() {
    // 쾌속 모터
    const speedCost = (gameState.upgrades.speed >= 5) ? '최대' : `${(gameState.upgrades.speed + 1) * 200}G 강화`;
    const speedBtn = document.querySelector('#up-speed .btn-upgrade');
    speedBtn.innerText = speedCost;
    if (gameState.upgrades.speed >= 5) speedBtn.disabled = true;
    document.getElementById('lblSpeedVal').innerText = gameState.upgrades.speed > 0 ? `시간 -${gameState.upgrades.speed * 15}%` : '기본';
    
    // 포장 박스
    const packCost = (gameState.upgrades.package >= 5) ? '최대' : `${(gameState.upgrades.package + 1) * 350}G 강화`;
    const packBtn = document.querySelector('#up-package .btn-upgrade');
    packBtn.innerText = packCost;
    if (gameState.upgrades.package >= 5) packBtn.disabled = true;
    
    // 물류 계약
    const shipCost = (gameState.upgrades.shipping >= 5) ? '최대' : `${(gameState.upgrades.shipping + 1) * 500}G 강화`;
    const shipBtn = document.querySelector('#up-shipping .btn-upgrade');
    shipBtn.innerText = shipCost;
    if (gameState.upgrades.shipping >= 5) shipBtn.disabled = true;
}

// 7. 직원 고용 UI 상태 동기화
function updateStaffDisplays() {
    const chefRow = document.getElementById('staff-chef');
    const chefStatus = chefRow.querySelector('.lbl-status');
    const chefBtn = chefRow.querySelector('.btn-hire');
    
    if (gameState.staff.chef) {
        chefStatus.innerText = "근무 중";
        chefStatus.className = "lbl-status text-gold";
        chefBtn.innerText = "고용 완료";
        chefBtn.disabled = true;
    } else {
        chefStatus.innerText = "미고용";
        chefStatus.className = "lbl-status text-red";
        chefBtn.innerText = "800G 고용";
        chefBtn.disabled = false;
    }
    
    const riderRow = document.getElementById('staff-rider');
    const riderStatus = riderRow.querySelector('.lbl-status');
    const riderBtn = riderRow.querySelector('.btn-hire');
    
    if (gameState.staff.rider) {
        riderStatus.innerText = "근무 중";
        riderStatus.className = "lbl-status text-gold";
        riderBtn.innerText = "고용 완료";
        riderBtn.disabled = true;
    } else {
        riderStatus.innerText = "미고용";
        riderStatus.className = "lbl-status text-red";
        riderBtn.innerText = "1200G 고용";
        riderBtn.disabled = false;
    }
}

// --- 세계 랭킹 실시간 시스템 ---

// 1. 랭킹 목록 업데이트 및 플레이어 오버테이크 감지
function updateLeaderboard() {
    // 플레이어 스코어 덮어쓰기
    const playerRow = gameState.leaderboard.find(l => l.isPlayer);
    const oldScore = playerRow.score;
    playerRow.score = gameState.lifetimeGold;
    
    // 라이벌 스코어 미세 상승 시뮬레이션 (영업 상태일 때만)
    if (gameState.isOpen) {
        gameState.leaderboard.forEach(row => {
            if (!row.isPlayer) {
                // 랭크 등급에 비례해서 증가량 상이하게 설계
                const add = Math.floor(Math.random() * (row.score < 10000 ? 5 : 20));
                row.score += add;
            }
        });
    }
    
    // 랭킹 재정렬
    const oldRanks = [...gameState.leaderboard].sort((a,b) => b.score - a.score);
    const oldPlayerRank = oldRanks.findIndex(r => r.isPlayer) + 1;
    
    gameState.leaderboard.sort((a,b) => b.score - a.score);
    const newPlayerRank = gameState.leaderboard.findIndex(r => r.isPlayer) + 1;
    
    // 추월 감지 알림 배너 (예: 9위 -> 8위 등으로 순위 상승 시)
    if (newPlayerRank < oldPlayerRank && oldGold > 0) {
        const rival = gameState.leaderboard[newPlayerRank]; // 추월당한 라이벌
        showOvertakeBanner(newPlayerRank, rival.name.split(' ')[0]);
    }
    
    oldGold = gameState.gold; // 추월 비교 기준용
}

let oldGold = 0;

// 2. 명예의 전당 모달 렌더링
function renderLeaderboard() {
    const list = document.getElementById('rankingList');
    if (!list) return;
    
    list.innerHTML = '';
    gameState.leaderboard.forEach((row, index) => {
        const div = document.createElement('div');
        div.className = "leaderboard-row" + (row.isPlayer ? " player" : "");
        
        let medal = `${index + 1}위`;
        if (index === 0) medal = '🥇 1위';
        else if (index === 1) medal = '🥈 2위';
        else if (index === 2) medal = '🥉 3위';
        
        div.innerHTML = `
            <span class="rank">${medal}</span>
            <span class="brand">${row.name} <small>(${row.brand})</small></span>
            <span class="score">${row.score.toLocaleString()}G</span>
        `;
        list.appendChild(div);
    });
}

// 3. 랭킹 추월 애니메이션 알림창
function showOvertakeBanner(newRank, rivalName) {
    const banner = document.getElementById('overtakeBanner');
    const msg = document.getElementById('overtakeMsg');
    
    msg.innerText = `라이벌 추월! 세계 랭킹 ${newRank}위 등격! (${rivalName})`;
    banner.classList.add('show');
    
    setTimeout(() => {
        banner.classList.remove('show');
    }, 4000);
}

// 4. 레벨업 알림 토스트
function showLevelUpToast(lvl) {
    const toast = document.getElementById('levelUpToast');
    const details = document.getElementById('levelUpDetails');
    
    // 레벨업 시 해금 설명 매핑
    const unlocks = {
        2: "레벨 2! 🌾크리스피 가루 및 🛢️카놀라유 해금!",
        3: "레벨 3! 🧪양념 제작소(Sauce Lab) 전격 해금!",
        4: "레벨 4! 🍶간장 치킨 소스 조리법 추가 해금!",
        5: "레벨 5! 🛵배달 플랫폼 제휴! 주문 주기가 빨라집니다.",
        6: "레벨 6! 🌾건강 쌀가루 해금 (웰빙 치킨 판매 가능)",
        7: "레벨 7! 🍟사이드 메뉴 (감자튀김/치즈볼) 동시 해금!",
        8: "레벨 8! 🛢️프리미엄 올리브유 및 황금올리브 치킨 해금!",
        9: "레벨 9! 🧈버터 해금 및 허니버터 치킨 제작법 추가!",
        10: "레벨 10! 👑본격 프랜차이즈화 돌입! 판매 수익 1.5배 증가!"
    };
    
    const desc = unlocks[lvl] || `레벨 ${lvl} 달성! 전체 치킨 단가 +2% 영구 버프 가산!`;
    details.innerText = desc;
    
    toast.classList.add('show');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 4500);
}

// 5. 패널티 알림 토스트
function showPenaltyToast(msg) {
    // 기존 패널티 토스트가 있으면 제거
    let existing = document.getElementById('penaltyToast');
    if (existing) existing.remove();
    
    const toast = document.createElement('div');
    toast.id = 'penaltyToast';
    toast.className = 'penalty-toast show';
    toast.innerHTML = `<span class="penalty-icon">⚠️</span><span>${msg}</span>`;
    document.body.appendChild(toast);
    
    setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.remove(), 500);
    }, 2500);
}

// --- 구매 및 업그레이드 수동 커맨드 ---

// 1. 재료 상점 구매
function buyIngredient(item, cost, qty) {
    // 물류 도매 계약 할인율 반영 (최대 50% 할인)
    const discount = 1 - (gameState.upgrades.shipping * 0.1);
    const finalCost = Math.round(cost * discount);
    
    if (gameState.gold < finalCost) {
        alert("보유 코인이 부족합니다!");
        return;
    }
    
    // 코인 차감
    gameState.gold -= finalCost;
    
    // 수량 가산
    if (item === 'chicken') {
        gameState.ingredients.chicken += qty;
    } else if (item.startsWith('flour-')) {
        const sub = item.replace('flour-', '');
        gameState.ingredients.flour[sub] += qty;
    } else if (item.startsWith('oil-')) {
        const sub = item.replace('oil-', '');
        gameState.ingredients.oil[sub] += qty;
    } else if (item.startsWith('mat-')) {
        const sub = item.replace('mat-', '');
        gameState.ingredients.mats[sub] += qty;
    }
    
    updateHeaderDisplay();
    updateKitchenDisplays();
    saveGame();
    // 구매 피드백 처리 완료
}

// 2. 튀김기 해금
function unlockFryer(id, cost) {
    if (gameState.gold < cost) {
        alert("튀김기 잠금 해제를 위한 코인이 부족합니다!");
        return;
    }
    
    gameState.gold -= cost;
    gameState.fryers[id].active = true;
    
    updateHeaderDisplay();
    renderFryers();
    saveGame();
}

// 3. 업그레이드 강화
function buyUpgrade(type, cost) {
    const currentLvl = gameState.upgrades[type];
    if (currentLvl >= 5) {
        alert("이미 최대 레벨까지 업그레이드되었습니다.");
        return;
    }
    
    // 가격 계산 공식 (기본가격 * (레벨+1))
    const finalCost = cost * (currentLvl + 1);
    
    if (gameState.gold < finalCost) {
        alert("업그레이드 강화 코인이 부족합니다!");
        return;
    }
    
    gameState.gold -= finalCost;
    gameState.upgrades[type] += 1;
    
    updateHeaderDisplay();
    updateUpgradeDisplays();
    saveGame();
}

// 4. 직원 고용
function hireStaff(type, cost) {
    if (gameState.staff[type]) return;
    
    if (gameState.gold < cost) {
        alert("직원 채용 코인이 부족합니다!");
        return;
    }
    
    gameState.gold -= cost;
    gameState.staff[type] = true;
    
    updateHeaderDisplay();
    updateStaffDisplays();
    saveGame();
    
    // 배달 자동 서빙 즉시 체크
    if (type === 'rider') {
        autoServeOrders();
    }
}

// --- 엔딩 시네마틱 및 꽃가루 효과 ---

// 1. 엔딩 트리거
function triggerEnding() {
    // 게임 일시 중단 및 모달 열기
    gameState.isOpen = false;
    document.getElementById('openShopToggle').checked = false;
    toggleShopOpen(false);
    
    const modal = document.getElementById('endingModal');
    modal.classList.add('active');
    
    document.getElementById('ending-lbl-level').innerText = `Level ${gameState.level}`;
    document.getElementById('ending-lbl-gold').innerText = `${gameState.lifetimeGold.toLocaleString()}G`;
    document.getElementById('ending-lbl-sold').innerText = `${gameState.soldCount}마리`;
    
    startConfetti();
}

// 2. 꽃가루 효과 가동
function startConfetti() {
    const container = document.getElementById('confettiContainer');
    if (!container) return;
    container.innerHTML = '';
    
    const colors = ['#fbbf24', '#f97316', '#38bdf8', '#a78bfa', '#f43f5e', '#34d399'];
    
    for (let i = 0; i < 60; i++) {
        const c = document.createElement('div');
        c.className = 'confetti';
        c.style.backgroundColor = colors[Math.floor(Math.random() * colors.length)];
        c.style.left = `${Math.random() * 100}%`;
        c.style.animationDelay = `${Math.random() * 3}s`;
        c.style.transform = `rotate(${Math.random() * 360}deg)`;
        container.appendChild(c);
    }
}

// 3. 엔딩에서 무한모드 선택
function enterInfiniteMode() {
    gameState.infiniteMode = true;
    document.getElementById('endingModal').classList.remove('active');
    saveGame();
    alert("축하합니다! 이제 치킨스타 매장을 영원히 이어 플레이할 수 있으며, 20레벨 이상 무한 성장이 계속 지원됩니다!");
}

// --- 데이터 세이브 및 불러오기 ---

function saveGame() {
    // 튀김기 정보 중 타이머 및 진행도 정보를 제거하고 필요한 상태만 저장
    const fryersState = {};
    for (let key in gameState.fryers) {
        const f = gameState.fryers[key];
        fryersState[key] = {
            active: f.active,
            frying: false, // 로딩 시 튀김 동작은 중단 상태로 불러옴
            progress: 0,
            chickenType: 'fried',
            flour: 'basic',
            oil: 'soy'
        };
    }
    
    const saveData = {
        gold: gameState.gold,
        lifetimeGold: gameState.lifetimeGold,
        level: gameState.level,
        soldCount: gameState.soldCount,
        infiniteMode: gameState.infiniteMode,
        ingredients: gameState.ingredients,
        sauces: gameState.sauces,
        unlockedSauces: gameState.unlockedSauces,
        chickenStock: gameState.chickenStock,
        fryers: fryersState,
        upgrades: gameState.upgrades,
        staff: gameState.staff
    };
    
    localStorage.setItem('chicken_tycoon_save', JSON.stringify(saveData));
}

function loadGame() {
    const raw = localStorage.getItem('chicken_tycoon_save');
    if (!raw) {
        // 기본 튀김가루 및 식재료 해금 동기화
        checkRoomUnlocks();
        updateMarketCards();
        updateSauceLabState();
        return;
    }
    
    try {
        const load = JSON.parse(raw);
        
        gameState.gold = load.gold ?? 0;
        gameState.lifetimeGold = load.lifetimeGold ?? 0;
        gameState.level = load.level ?? 1;
        gameState.soldCount = load.soldCount ?? 0;
        gameState.infiniteMode = load.infiniteMode ?? false;
        
        if (load.ingredients) {
            gameState.ingredients.chicken = Infinity;
            if (load.ingredients.flour) gameState.ingredients.flour = { ...gameState.ingredients.flour, ...load.ingredients.flour };
            if (load.ingredients.oil) gameState.ingredients.oil = { ...gameState.ingredients.oil, ...load.ingredients.oil };
            if (load.ingredients.mats) gameState.ingredients.mats = { ...gameState.ingredients.mats, ...load.ingredients.mats };
        }
        
        if (load.sauces) gameState.sauces = { ...gameState.sauces, ...load.sauces };
        if (load.unlockedSauces) gameState.unlockedSauces = { ...gameState.unlockedSauces, ...load.unlockedSauces };
        if (load.chickenStock) gameState.chickenStock = { ...gameState.chickenStock, ...load.chickenStock };
        
        if (load.fryers) {
            for (let id in load.fryers) {
                if (gameState.fryers[id]) {
                    gameState.fryers[id].active = load.fryers[id].active;
                }
            }
        }
        
        if (load.upgrades) gameState.upgrades = { ...gameState.upgrades, ...load.upgrades };
        if (load.staff) gameState.staff = { ...gameState.staff, ...load.staff };
        
        // 랭킹보드 플레이어 스코어 대입
        oldGold = gameState.gold;
        
        // UI 리렌더링
        updateHeaderDisplay();
        checkRoomUnlocks();
        updateMarketCards();
        updateSauceLabState();
        updateInventoryDisplay();
        renderFryers();
        updateUpgradeDisplays();
        updateStaffDisplays();
        updateKitchenDisplays();
        
    } catch (e) {
        console.error("데이터 로드 오류, 초기화 상태로 진행합니다.", e);
    }
}

function resetGame() {
    if (confirm("정말로 모든 게임 데이터를 삭제하고 처음부터 다시 시작하시겠습니까?")) {
        localStorage.removeItem('chicken_tycoon_save');
        location.reload();
    }
}

// --- DOM 이벤트 및 초기 시동 ---

document.addEventListener('DOMContentLoaded', () => {
    // 데이터 복원
    loadGame();
    
    // 영업 시작 스위치 바인딩
    const openToggle = document.getElementById('openShopToggle');
    openToggle.addEventListener('change', (e) => {
        toggleShopOpen(e.target.checked);
    });
    
    // 조리 옵션 셀렉터 변경 시 요약 업데이트
    document.getElementById('selFlour').addEventListener('change', updateKitchenDisplays);
    document.getElementById('selOil').addEventListener('change', updateKitchenDisplays);
    
    // 탭 이동 이벤트 바인딩
    document.querySelectorAll('.nav-btn').forEach(btn => {
        btn.addEventListener('click', () => {
            if (btn.classList.contains('locked')) {
                const cost = btn.getAttribute('data-unlock');
                alert(`잠겨있습니다! 누적 골드 ${cost}G 이상 달성 시 해금됩니다.`);
                return;
            }
            
            // 내비 바 버튼 활성화 제어
            document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            
            // 실제 컨텐츠 전환
            const targetTab = btn.getAttribute('data-tab');
            document.querySelectorAll('.room-tab').forEach(tab => tab.classList.remove('active'));
            document.getElementById(targetTab).classList.add('active');
            
            // 주방으로 올 때 재고 및 믹싱 재고 리렌더링
            if (targetTab === 'tab-kitchen') {
                updateKitchenDisplays();
            }
        });
    });
    
    // 믹싱 버튼 바인딩
    document.getElementById('btnMixSauce').addEventListener('click', mixSauce);
    
    // 재료 상점 구매 버튼 바인딩
    document.querySelectorAll('.market-card .btn-buy').forEach(btn => {
        btn.addEventListener('click', () => {
            const item = btn.getAttribute('data-item');
            const cost = parseInt(btn.getAttribute('data-cost'));
            const qty = parseInt(btn.getAttribute('data-qty'));
            buyIngredient(item, cost, qty);
        });
    });
    
    // 업그레이드 버튼 바인딩
    document.querySelectorAll('.upgrade-row .btn-upgrade').forEach(btn => {
        btn.addEventListener('click', () => {
            const type = btn.getAttribute('data-upgrade');
            const cost = parseInt(btn.getAttribute('data-cost'));
            buyUpgrade(type, cost);
        });
    });
    
    // 직원 고용 버튼 바인딩
    document.querySelectorAll('.staff-row .btn-hire').forEach(btn => {
        btn.addEventListener('click', () => {
            const staff = btn.getAttribute('data-staff');
            const cost = parseInt(btn.getAttribute('data-cost'));
            hireStaff(staff, cost);
        });
    });
    
    // 튀김기 리스너 및 렌더러
    // 먼저 HTML에 이미 존재하는 튀김기 버튼에 이벤트 바인딩
    document.querySelectorAll('.btn-fry').forEach(btn => {
        const fryerId = parseInt(btn.getAttribute('data-fryer-id'));
        btn.addEventListener('click', () => startFrying(fryerId));
    });
    renderFryers();
    
    // 상점 해금에 맞는 드롭다운 아이템 동적 구성
    rebuildKitchenDropdowns();
    
    // 랭킹 모달 이벤트
    const rankModal = document.getElementById('rankingModal');
    document.getElementById('btnRanking').addEventListener('click', () => {
        updateLeaderboard();
        renderLeaderboard();
        rankModal.classList.add('active');
    });
    
    document.getElementById('btnCloseRanking').addEventListener('click', () => {
        rankModal.classList.remove('active');
    });
    
    // 게임 초기화
    document.getElementById('btnReset').addEventListener('click', resetGame);
    
    // 엔딩 무한모드 돌입 버튼
    document.getElementById('btnInfiniteMode').addEventListener('click', enterInfiniteMode);
    
    // 1초 주기로 랭킹 갱신 시뮬레이션 및 데이터 세이브
    setInterval(() => {
        if (gameState.isOpen) {
            updateLeaderboard();
        }
    }, 4000);
});

// 상점 아이템 구매 현황 등에 맞춰 주방 튀김가루 및 오일 드롭다운 목록 재생성
function rebuildKitchenDropdowns() {
    const selFlour = document.getElementById('selFlour');
    const selOil = document.getElementById('selOil');
    
    // 초기화
    selFlour.innerHTML = `<option value="basic">일반 밀가루 (기본 - 무제한)</option>`;
    selOil.innerHTML = `<option value="soy">대두유 (기본 - 무제한)</option>`;
    
    // 튀김가루 등급 검사 및 추가
    if (gameState.level >= 2) {
        selFlour.innerHTML += `<option value="crispy">크리스피 가루 (보유)</option>`;
        selOil.innerHTML += `<option value="canola">카놀라유 (보유)</option>`;
    }
    if (gameState.level >= 6) {
        selFlour.innerHTML += `<option value="rice">건강 쌀가루 (보유)</option>`;
    }
    if (gameState.level >= 8) {
        selOil.innerHTML += `<option value="olive">프리미엄 올리브유 (보유)</option>`;
    }
}

// 튀김가루 및 오일 드롭다운 구성 동적으로 반영할 때, 마켓 구매 시 튀김 옵션이 갱신되도록 래핑
const originalBuy = buyIngredient;
buyIngredient = function(item, cost, qty) {
    originalBuy(item, cost, qty);
    rebuildKitchenDropdowns();
    updateKitchenDisplays();
};
