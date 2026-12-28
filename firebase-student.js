import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import {
  getAuth, RecaptchaVerifier, signInWithPhoneNumber,
  createUserWithEmailAndPassword, sendEmailVerification,
  signInWithEmailAndPassword, sendPasswordResetEmail, signOut,
  onAuthStateChanged, reload
} from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';
import { getFirestore, doc, setDoc, getDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

const firebaseConfig = {
  apiKey: 'AIzaSyBmYCYaj-b5rZPFV63oqQg4JSjXR3rO5lo',
  authDomain: 'sjpvv-iti-student-portal.firebaseapp.com',
  projectId: 'sjpvv-iti-student-portal',
  storageBucket: 'sjpvv-iti-student-portal.firebasestorage.app',
  messagingSenderId: '574505438679',
  appId: '1:574505438679:web:6ec652d70dfb1445e1cf92',
  measurementId: 'G-6Z1V2NS86B'
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = id => document.getElementById(id);
let registrationConfirmation = null;
let loginConfirmation = null;
let registrationRecaptcha = null;
let loginRecaptcha = null;
let registrationVerifiedUser = null;

function status(id, message, type = 'info') {
  const el = $(id); if (!el) return;
  el.textContent = message; el.className = `portal-status ${type}`; el.style.display = 'block';
}
function errorMessage(error) {
  const map = {
    'auth/invalid-phone-number': 'Enter a valid 10-digit Indian mobile number.',
    'auth/too-many-requests': 'Too many attempts. Please wait and try again later.',
    'auth/quota-exceeded': 'SMS quota exceeded for this Firebase project. Try later or check billing/limits.',
    'auth/captcha-check-failed': 'reCAPTCHA verification failed. Refresh the page and try again.',
    'auth/operation-not-allowed': 'This sign-in method is not enabled in Firebase Authentication.',
    'auth/email-already-in-use': 'This email is already registered. Please sign in instead.',
    'auth/weak-password': 'Choose a password with at least 8 characters.',
    'auth/invalid-credential': 'Email or password is incorrect.',
    'auth/user-not-found': 'No account was found for these details.',
    'auth/wrong-password': 'Email or password is incorrect.',
    'auth/invalid-verification-code': 'The SMS code is incorrect. Check it and try again.',
    'auth/code-expired': 'The SMS code expired. Send a new code.',
    'auth/unauthorized-domain': 'This Netlify domain is not authorized in Firebase Authentication.'
  };
  return map[error?.code] || error?.message || 'Something went wrong. Please try again.';
}
function phoneE164(inputId) {
  const raw = $(inputId)?.value.trim().replace(/[\s()-]/g, '') || '';
  if (/^\+91[6-9]\d{9}$/.test(raw)) return raw;
  if (/^[6-9]\d{9}$/.test(raw)) return `+91${raw}`;
  throw new Error('Enter a valid 10-digit Indian mobile number.');
}
function usernameFor(name, uid) {
  const clean = name.normalize('NFKD').replace(/[^a-zA-Z0-9]/g, '').slice(0, 24) || 'Student';
  return `SJPVV_${clean}_${uid.slice(-4).toUpperCase()}`;
}
function setBusy(buttonId, busy, label) {
  const b = $(buttonId); if (!b) return;
  b.disabled = busy; if (label) b.textContent = label;
}
function makeRecaptcha(containerId, which) {
  const current = which === 'registration' ? registrationRecaptcha : loginRecaptcha;
  if (current) { try { current.clear(); } catch {} }
  const verifier = new RecaptchaVerifier(auth, containerId, { size: 'normal' });
  if (which === 'registration') registrationRecaptcha = verifier; else loginRecaptcha = verifier;
  return verifier;
}
function resetRecaptcha(which) {
  const v = which === 'registration' ? registrationRecaptcha : loginRecaptcha;
  if (v) { try { v.clear(); } catch {} }
  if (which === 'registration') registrationRecaptcha = null; else loginRecaptcha = null;
}

$('verifyChannel')?.addEventListener('change', () => {
  const emailMode = $('verifyChannel').value === 'email';
  $('emailPasswordWrap').hidden = !emailMode;
  $('studentOtpArea').hidden = emailMode;
  $('studentRegisterBtn').disabled = true;
  registrationVerifiedUser = null; registrationConfirmation = null;
  resetRecaptcha('registration');
});
$('loginMethod')?.addEventListener('change', () => {
  const emailMode = $('loginMethod').value === 'email';
  $('loginPasswordWrap').hidden = !emailMode;
  $('loginContactLabel').innerHTML = emailMode
    ? 'Registered email<input id="studentLoginContact" required type="email" autocomplete="username" placeholder="name@example.com">'
    : 'Registered mobile number<input id="studentLoginContact" required type="tel" inputmode="numeric" placeholder="10-digit mobile number">';
  $('studentLoginBtn').textContent = emailMode ? 'Sign in' : 'Send login OTP';
  $('studentLoginOtpWrap').hidden = true; loginConfirmation = null; resetRecaptcha('login');
});

$('sendStudentOtp')?.addEventListener('click', async () => {
  try {
    setBusy('sendStudentOtp', true, 'Please wait…');
    const channel = $('verifyChannel').value;
    const email = $('stuEmail').value.trim();
    if (channel === 'email') {
      if (!email) throw new Error('Enter your email address.');
      const password = $('stuPassword').value;
      if (password.length < 8) throw new Error('Create a password with at least 8 characters.');
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await sendEmailVerification(credential.user);
      registrationVerifiedUser = credential.user;
      status('studentRegStatus', 'Verification link sent. Open the email and click the link, then return here and sign in. Email verification links are used here; six-digit email OTP is not configured.', 'success');
      $('studentRegisterBtn').disabled = true;
    } else {
      const number = phoneE164('stuMobile');
      const verifier = makeRecaptcha('recaptcha-container', 'registration');
      registrationConfirmation = await signInWithPhoneNumber(auth, number, verifier);console.log('Firebase phone OTP request succeeded.');
      $('studentOtpArea').hidden = false;
      status('studentRegStatus', 'SMS sent. Enter the six-digit code received on your phone.', 'success');
    }
} catch (e) {
  console.error('Registration OTP error:', e.code, e.message);
  status('studentRegStatus', errorMessage(e), 'error');
  resetRecaptcha('registration');
} finally {
  setBusy('sendStudentOtp', false, 'Send SMS code / verification email');
}
});

$('verifyStudentOtp')?.addEventListener('click', async () => {
  try {
    const code = $('studentOtp').value.trim();
    if (!/^\d{6}$/.test(code)) throw new Error('Enter the six-digit SMS code.');
    const result = await registrationConfirmation.confirm(code);
    registrationVerifiedUser = result.user;
    $('studentRegisterBtn').disabled = false;
    status('studentRegStatus', 'Mobile number verified. Complete your registration.', 'success');
  } catch (e) { status('studentRegStatus', errorMessage(e), 'error'); }
});

$('studentRegistration')?.addEventListener('submit', async e => {
  e.preventDefault();
  try {
    const user = auth.currentUser || registrationVerifiedUser;
    if (!user) throw new Error('Verify your mobile number or create your email account first.');
    if ($('verifyChannel').value === 'email') {
      await reload(user);
      if (!user.emailVerified) throw new Error('Please click the verification link sent to your email, then sign in and complete registration.');
    }
    const name = $('stuName').value.trim();
    const mobile = $('stuMobile').value.trim();
    const email = $('stuEmail').value.trim().toLowerCase();
    const username = usernameFor(name, user.uid);
    const profile = {
      uid: user.uid, fullName: name, course: $('stuCourse').value,
      dateOfBirth: $('stuDob').value, gender: $('stuGender').value,
      mobile: user.phoneNumber || (mobile ? `+91${mobile}` : ''),
      email: user.email || email, username, status: 'pending_review',
      createdAt: serverTimestamp()
    };
    await setDoc(doc(db, 'students', user.uid), profile, { merge: true });
    $('generatedStudentUsername').textContent = username;
    $('studentCredentials').hidden = false;
    $('studentRegisterBtn').disabled = true;
    status('studentRegStatus', 'Registration details saved securely. Admission is pending institute review.', 'success');
    showDashboard(user, profile);
  } catch (e) { status('studentRegStatus', errorMessage(e), 'error'); }
});

$('studentLoginForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  try {
    if ($('loginMethod').value === 'email') {
      const email = $('studentLoginContact').value.trim();
      const result = await signInWithEmailAndPassword(auth, email, $('studentLoginPassword').value);
      if (!result.user.emailVerified) {
        await sendEmailVerification(result.user);
        await signOut(auth);
        throw new Error('Please verify your email using the link sent to your inbox, then sign in again.');
      }
      status('studentLoginStatus', 'Signed in successfully.', 'success');
      await loadDashboard(result.user);
    } else {
      const number = phoneE164('studentLoginContact');
      const verifier = makeRecaptcha('login-recaptcha-container', 'login');
      loginConfirmation = await signInWithPhoneNumber(auth, number, verifier);
      $('studentLoginOtpWrap').hidden = false;
      status('studentLoginStatus', 'Login SMS sent. Enter the six-digit code.', 'success');
    }
  } catch (e) { status('studentLoginStatus', errorMessage(e), 'error'); resetRecaptcha('login'); }
});
$('verifyLoginOtp')?.addEventListener('click', async () => {
  try {
    const code = $('studentLoginOtp').value.trim();
    if (!/^\d{6}$/.test(code)) throw new Error('Enter the six-digit SMS code.');
    const result = await loginConfirmation.confirm(code);
    status('studentLoginStatus', 'Signed in successfully.', 'success');
    await loadDashboard(result.user);
  } catch (e) { status('studentLoginStatus', errorMessage(e), 'error'); }
});

async function loadDashboard(user) {
  const snap = await getDoc(doc(db, 'students', user.uid));
  if (!snap.exists()) {
    status('studentLoginStatus', 'Authentication succeeded, but no student registration profile was found. Please complete registration first.', 'error');
    return;
  }
  showDashboard(user, snap.data());
}
function showDashboard(user, profile) {
  $('studentDashboard').classList.add('active');
  $('studentWelcomeName').textContent = profile.fullName || user.displayName || 'Student';
  $('studentDashboardUsername').textContent = profile.username || 'Not assigned';
  $('studentProfile').replaceChildren();
  [['Course', profile.course], ['Mobile', profile.mobile], ['Email', profile.email], ['Admission status', profile.status || 'pending_review']].forEach(([label, value]) => {
    const li = document.createElement('li'); li.textContent = `${label}: ${value || 'Not provided'}`; $('studentProfile').append(li);
  });
  $('studentCredentials').hidden = false;
  $('generatedStudentUsername').textContent = profile.username || 'Not assigned';
}
$('studentLogout')?.addEventListener('click', async () => {
  await signOut(auth); $('studentDashboard').classList.remove('active');
  status('studentLoginStatus', 'You have signed out.', 'success');
});
$('showForgotPassword')?.addEventListener('click', () => { $('forgotPasswordForm').hidden = !$('forgotPasswordForm').hidden; });
$('showForgotUsername')?.addEventListener('click', () => { $('forgotUsernameForm').hidden = !$('forgotUsernameForm').hidden; });
$('forgotPasswordForm')?.addEventListener('submit', async e => {
  e.preventDefault();
  try { await sendPasswordResetEmail(auth, $('forgotPasswordContact').value.trim()); status('forgotPasswordResult', 'Password reset link sent. Check your inbox and spam folder.', 'success'); }
  catch (err) { status('forgotPasswordResult', errorMessage(err), 'error'); }
});
onAuthStateChanged(auth, user => { if (user && user.emailVerified) loadDashboard(user).catch(() => {}); });
