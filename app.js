let currentMode = 'idle';
let valveClosed = false;
let savedWater = 142.5;
let flowHistory = Array(25).fill(0);
let leakTicks = 0;

const flowEl = document.getElementById('flowValue');
const pressureEl = document.getElementById('pressureValue');
const moistureEl = document.getElementById('moistureValue');
const flowNoteEl = document.getElementById('flowNote');
const pressureNoteEl = document.getElementById('pressureNote');
const moistureNoteEl = document.getElementById('moistureNote');
const valveStatusEl = document.getElementById('valveStatusText');
const alertBanner = document.getElementById('alertBanner');
const alertTitle = document.getElementById('alertTitle');
const alertDesc = document.getElementById('alertDesc');
const statusBadge = document.getElementById('systemStatusBadge');
const statusText = document.getElementById('systemStatusText');
const autoShutoffToggle = document.getElementById('autoShutoffToggle');
const savedWaterEl = document.getElementById('savedWater');
const logBody = document.getElementById('eventLogBody');
const canvas = document.getElementById('flowChart');
const ctx = canvas.getContext('2d');

function playBeep() {
  try {
    const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, audioCtx.currentTime);
    gain.gain.setValueAtTime(0.12, audioCtx.currentTime);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start();
    osc.stop(audioCtx.currentTime + 0.25);
  } catch (e) {}
}

function addLog(eventType, flow, pressure, action) {
  const now = new Date().toLocaleTimeString('ar-EG');
  const tr = document.createElement('tr');
  tr.innerHTML = `
    <td>${now}</td>
    <td>${eventType}</td>
    <td>${flow.toFixed(2)}</td>
    <td>${pressure.toFixed(2)}</td>
    <td>${action}</td>
  `;
  logBody.prepend(tr);
  if (logBody.children.length > 12) {
    logBody.removeChild(logBody.lastChild);
  }
}

function triggerAlert(title, desc, severe = false) {
  alertTitle.textContent = title;
  alertDesc.textContent = desc;
  alertBanner.classList.remove('hidden');
  statusBadge.classList.add('danger');
  statusText.textContent = 'تحذير: تم رصد تسريب في الشبكة!';
  playBeep();

  if (severe && autoShutoffToggle.checked && !valveClosed) {
    closeMainValve('إغلاق تلقائي طارئ بواسطة النظام');
  }
}

function closeMainValve(reason = 'إغلاق يدوي من التطبيق') {
  valveClosed = true;
  valveStatusEl.textContent = 'مغلق (حماية نشطة)';
  valveStatusEl.className = 'metric-value valve-closed';
  savedWater += 3.5;
  savedWaterEl.textContent = savedWater.toFixed(1);
  addLog('إغلاق صمام المياه', 0.0, 3.1, reason);
}

function reopenMainValve() {
  valveClosed = false;
  currentMode = 'idle';
  leakTicks = 0;
  valveStatusEl.textContent = 'مفتوح (نشط)';
  valveStatusEl.className = 'metric-value valve-open';
  alertBanner.classList.add('hidden');
  statusBadge.classList.remove('danger');
  statusText.textContent = 'الشبكة آمنة – لا توجد تسريبات';
  addLog('إعادة تشغيل النظام', 0.0, 3.2, 'فتح الصمام الرئيسي واستقرار الشبكة');
}

function drawChart() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.15)';
  ctx.lineWidth = 1;
  for (let y = 30; y < canvas.height; y += 45) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(canvas.width, y);
    ctx.stroke();
  }

  ctx.strokeStyle = currentMode === 'hidden_leak' || currentMode === 'pipe_burst' ? '#f87171' : '#4cd7f6';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  flowHistory.forEach((val, idx) => {
    const x = (idx / (flowHistory.length - 1)) * canvas.width;
    const y = canvas.height - 20 - Math.min(val, 14) * 12;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();
}

function tick() {
  let flow = 0;
  let pressure = 3.2;
  let moisture = 14;

  if (valveClosed) {
    flow = 0.0;
    pressure = 3.15;
    moisture = 15;
    flowNoteEl.textContent = 'تم قطع المياه لحماية المنزل من الهدر';
  } else if (currentMode === 'idle') {
    flow = 0.0;
    pressure = 3.2 + (Math.random() * 0.04 - 0.02);
    moisture = 14;
    flowNoteEl.textContent = 'الحالة الطبيعية: 0.00 عند غلق الصنابير';
    pressureNoteEl.textContent = 'الضغط مستقر داخل الشبكة المنزلية';
    moistureNoteEl.textContent = 'مستوى جفاف طبيعي خلف الحوائط';
  } else if (currentMode === 'normal') {
    flow = 4.4 + (Math.random() * 0.4 - 0.2);
    pressure = 2.85;
    moisture = 15;
    flowNoteEl.textContent = 'استهلاك بشري طبيعي (تدفق مرتفع قصير المدة)';
    pressureNoteEl.textContent = 'انخفاض طبيعي مؤقت أثناء فتح الصنبور';
  } else if (currentMode === 'hidden_leak') {
    flow = 0.36 + (Math.random() * 0.05);
    pressure = 2.65;
    moisture = Math.min(68, 28 + leakTicks * 4);
    leakTicks++;
    flowNoteEl.textContent = 'تحذير: تدفق بطيء مستمر رغم غلق الصنابير!';
    pressureNoteEl.textContent = 'هبوط تدريجي في الضغط الهيدروليكي';
    moistureNoteEl.textContent = 'ارتفاع رطوبة الجدار الداخلي (خط المطبخ)';
    if (leakTicks === 2) {
      triggerAlert(
        'تنبيه: تسريب مياه غير مرئي داخل الجدار!',
        'تم رصد تدفق مستمر بمعدل 0.36 لتر/دقيقة مع ارتفاع الرطوبة خلف حائط المطبخ.',
        false
      );
      addLog('تسريب غير مرئي', flow, pressure, 'إرسال إشعار تحذيري للمستخدم');
    }
    if (leakTicks >= 6 && autoShutoffToggle.checked) {
      closeMainValve('إغلاق تلقائي لعدم استجابة المستخدم للتسريب');
    }
  } else if (currentMode === 'pipe_burst') {
    flow = 12.4 + (Math.random() * 0.6);
    pressure = 1.15;
    moisture = 85;
    flowNoteEl.textContent = 'خطر: تدفق مفرط مفاجئ في الخط الرئيسي!';
    pressureNoteEl.textContent = 'انهيار مفاجئ في ضغط الشبكة';
    moistureNoteEl.textContent = 'تشبع مائي مرتفع جداً';
    triggerAlert(
      'حالة طوارئ: كسر مفاجئ في شبكة المياه!',
      'انخفاض حاد في الضغط وتدفق يتجاوز 12 لتر/دقيقة. تم تفعيل الحماية التلقائية.',
      true
    );
  }

  flowEl.textContent = flow.toFixed(2);
  pressureEl.textContent = pressure.toFixed(2);
  moistureEl.textContent = Math.round(moisture);

  flowHistory.push(flow);
  flowHistory.shift();
  drawChart();
}

document.querySelectorAll('[data-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    if (valveClosed && btn.dataset.mode !== 'idle') {
      reopenMainValve();
    }
    currentMode = btn.dataset.mode;
    leakTicks = 0;
    if (currentMode === 'idle' || currentMode === 'normal') {
      alertBanner.classList.add('hidden');
      statusBadge.classList.remove('danger');
      statusText.textContent = 'الشبكة آمنة – لا توجد تسريبات';
    }
    const labels = {
      idle: 'وضع السكون',
      normal: 'استخدام طبيعي لصنبور المياه',
      hidden_leak: 'بدء محاكاة تسريب غير مرئي',
      pipe_burst: 'بدء محاكاة كسر ماسورة'
    };
    addLog(labels[currentMode], parseFloat(flowEl.textContent), parseFloat(pressureEl.textContent), 'مراقبة نشطة');
  });
});

document.getElementById('shutoffBtn').addEventListener('click', () => closeMainValve('إغلاق يدوي فوري من شاشة التنبيه'));
document.getElementById('reopenValveBtn').addEventListener('click', reopenMainValve);
document.getElementById('dismissAlertBtn').addEventListener('click', () => alertBanner.classList.add('hidden'));
document.getElementById('clearLogBtn').addEventListener('click', () => { logBody.innerHTML = ''; });

addLog('تشغيل النظام', 0.0, 3.2, 'جميع المستشعرات متصلة وتعمل بكفاءة');
setInterval(tick, 1200);
tick();
