// Metronome State
let isPlaying = false;
let bpm = 60;
const MIN_BPM = 20;
const MAX_BPM = 280;
let beatsPerMeasure = 4; // Tracks the currently selected time signature

// Audio Context and Scheduling
let audioContext;
let currentNote = 0;          // Which beat we're on (0 for accent, 1+ for others)
let nextNoteTime = 0.0;       // When the next note is due
let lookahead = 25.0;         // How frequently to call scheduling function (in milliseconds)
let scheduleAheadTime = 0.1;  // How far ahead to schedule audio (sec)
let timerID;

// DOM Elements
const bpmDisplay = document.getElementById('bpm-display');
const playBtn = document.getElementById('play-btn');
const minusBtn = document.getElementById('minus-btn');
const plusBtn = document.getElementById('plus-btn');
const pendulum = document.getElementById('pendulum');
const pendulumWeight = document.querySelector('.pendulum-weight');
const iconPlay = document.querySelector('.icon-play');
const iconPause = document.querySelector('.icon-pause');

// Initialize Web Audio API on first interaction
function initAudio() {
    if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
}

// Update the BPM display and visual weight's position
function updateUI() {
    bpmDisplay.textContent = bpm;
    // Visually map sliding weight position (higher BPM -> lower weight, closer to pivot)
    // Pivot at bottom, top is 0%.
    // In our CSS, it's defined relative to top. 
    // Example: min BPM (20) -> weight at 10% from top
    // max BPM (280) -> weight at 90% from top (closer to 100% which is the bottom pivot)
    const percentage = ((bpm - MIN_BPM) / (MAX_BPM - MIN_BPM));
    const startTop = 15;
    const endTop = 85; 
    const mappedTop = startTop + percentage * (endTop - startTop);
    
    // We visually invert it so that slower = higher up
    // Wait, physically speaking: a metronome's weight higher up swings slower.
    // So 20 BPM -> higher up -> top = 15%.
    // 280 BPM -> lower down -> top = 85%.
    pendulumWeight.style.top = `${mappedTop}%`;
    
    // Update CSS animation duration based on BPM (one full swing left OR right is a beat)
    // 1 beat = 60 / BPM seconds.
    document.documentElement.style.setProperty('--metronome-anim-duration', `${60 / bpm}s`);
}

function nextNote() {
    // Advance current note and time by a beat...
    const secondsPerBeat = 60.0 / bpm;
    nextNoteTime += secondsPerBeat;
    
    currentNote++;
    if (currentNote >= beatsPerMeasure) { 
        currentNote = 0;
    }
}

function scheduleNote(beatNumber, time) {
    if (beatNumber === 0) {
        // Crisp Metallic Bell "Ding"
        const osc1 = audioContext.createOscillator();
        const osc2 = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        osc1.connect(gainNode);
        osc2.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        osc1.type = 'sine';
        osc2.type = 'sine';
        
        // High frequencies + inharmonic overtone for metallic feel
        osc1.frequency.value = 2500.0;
        osc2.frequency.value = 3500.0;
        
        gainNode.gain.setValueAtTime(0.5, time);
        // Slower decay for a bell ring
        gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.7);
        
        osc1.start(time);
        osc2.start(time);
        osc1.stop(time + 0.7);
        osc2.stop(time + 0.7);
    } else {
        // Standard weak tick
        const osc = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        osc.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        osc.type = 'triangle';
        osc.frequency.value = 800.0;
        gainNode.gain.setValueAtTime(0.2, time);
        
        // Fast decay for a dry click
        gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.1);
        
        osc.start(time);
        osc.stop(time + 0.1);
    }
}

function scheduler() {
    // While there are notes that will need to play before the next interval,
    // schedule them and advance the pointer.
    while (nextNoteTime < audioContext.currentTime + scheduleAheadTime) {
        scheduleNote(currentNote, nextNoteTime);
        nextNote();
    }
    timerID = setTimeout(scheduler, lookahead);
}

function togglePlay() {
    initAudio();
    if (audioContext.state === 'suspended') {
        audioContext.resume();
    }
    
    isPlaying = !isPlaying;
    
    if (isPlaying) {
        // Start playing
        currentNote = 0;
        nextNoteTime = audioContext.currentTime + 0.1;
        scheduler();
        iconPlay.style.display = 'none';
        iconPause.style.display = 'block';
        pendulum.style.animationPlayState = 'running';
        playBtn.style.boxShadow = 'inset 4px 4px 10px rgba(0,0,0,0.5)'; // Pressed state visual
    } else {
        // Stop playing
        clearTimeout(timerID);
        iconPlay.style.display = 'block';
        iconPause.style.display = 'none';
        pendulum.style.animationPlayState = 'paused';
        playBtn.style.boxShadow = '';
    }
}

function changeBPM(delta) {
    let newBpm = bpm + delta;
    if (newBpm < MIN_BPM) newBpm = MIN_BPM;
    if (newBpm > MAX_BPM) newBpm = MAX_BPM;
    
    if (newBpm !== bpm) {
        bpm = newBpm;
        updateUI();
    }
}

// Button Hold Logic for rapid adjustment
let buttonHoldTimer;
let buttonHoldInterval;

function startHoldChange(delta) {
    changeBPM(delta);
    buttonHoldTimer = setTimeout(() => {
        buttonHoldInterval = setInterval(() => {
            changeBPM(delta * 2); // Change faster when holding
        }, 100);
    }, 400); // Wait 400ms before starting rapid change
}

function stopHoldChange() {
    clearTimeout(buttonHoldTimer);
    clearInterval(buttonHoldInterval);
}

// Event Listeners
playBtn.addEventListener('click', togglePlay);

// Minus Button
minusBtn.addEventListener('mousedown', () => startHoldChange(-1));
minusBtn.addEventListener('mouseup', stopHoldChange);
minusBtn.addEventListener('mouseleave', stopHoldChange);
minusBtn.addEventListener('touchstart', (e) => { e.preventDefault(); startHoldChange(-1); });
minusBtn.addEventListener('touchend', (e) => { e.preventDefault(); stopHoldChange(); });

// Plus Button
plusBtn.addEventListener('mousedown', () => startHoldChange(1));
plusBtn.addEventListener('mouseup', stopHoldChange);
plusBtn.addEventListener('mouseleave', stopHoldChange);
plusBtn.addEventListener('touchstart', (e) => { e.preventDefault(); startHoldChange(1); });
plusBtn.addEventListener('touchend', (e) => { e.preventDefault(); stopHoldChange(); });

// Time Signature Menu
const timeBtns = document.querySelectorAll('.time-btn');
timeBtns.forEach(btn => {
    btn.addEventListener('click', (e) => {
        timeBtns.forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        beatsPerMeasure = parseInt(e.target.getAttribute('data-beats'), 10);
        // Reset current note so the very next tick is an accent
        currentNote = 0; 
    });
});

// Initial UI Setup
updateUI();
