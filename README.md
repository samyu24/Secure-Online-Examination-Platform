# Secure Online Examination & Proctoring Platform

A state-of-the-art, high-fidelity secure online examination system designed to protect exam integrity. Built using pure front-end web technologies (HTML, Vanilla CSS, Vanilla JavaScript), it features multi-factor authentication (OTP), real-time proctoring monitor logs, and client-side end-to-end data encryption (E2EE).

---

## 🚀 Key Features

### 1. Client-Side End-to-End Encryption (E2EE)
- **Encryption Standard:** AES-GCM 256-bit encryption powered by the browser's native **Web Crypto API**.
- **Key Derivation:** Symmetric keys are dynamically derived from password credentials and exam passphrases using **PBKDF2** with a SHA-256 digest and 100,000 hashing iterations.
- **Crypto Sandbox Visualizer:** Integrated real-time plaintext-to-ciphertext visualization panels on both the Admin Exam Builder page and the Student Exam Room page to show data encryption and decryption pipelines in action.

### 2. Multi-Factor Authentication (OTP-MFA)
- Simulated multi-factor authentication flow displaying a mockup OTP alert card.
- Modern verification screen featuring automated code focus management (forward focus transition on entry, backward focus on backspace, and copy-paste support).

### 3. Real-Time Proctoring & Tracking Monitor
- **Lockdown Viewport:** Enforces HTML5 Fullscreen mode on active exam start.
- **Tab Visibility Tracking:** Hooks into the Page Visibility API (`visibilitychange` event) to flag if a student switches browser tabs or minimizes the window.
- **Window Focus Tracking:** Monitors window `blur` and `focus` events to detect clicking outside the exam, opening Developer Tools, or switching applications.
- **Auto-Submission Warning System:** Displays alert warnings and automatically logs student violations with precise timestamps. Exceeding 3 violations triggers automatic flagged exam submission.

### 4. Admin & Student Dashboards
- **Student Dashboard:** View list of available secured exams, gradesheets of past attempts, and security logs showing violation counts.
- **Admin Dashboard:**
  - **Manage Exams:** Reset default papers or configure new ones using the interactive Exam Builder (configure MCQ, True/False, or written text questions).
  - **Security Audit Logs:** Access comprehensive records of all student submissions, view final grades, and review detailed proctor logs capturing violation timestamps and event descriptions.

---

## 🎨 Design & Aesthetics
- Styled with modern **glassmorphism** panels (soft blur filters, linear glowing border highlights, and dark slate backgrounds).
- Load customized fonts (Outfit and JetBrains Mono) dynamically from Google Fonts.
- Responsive CSS layouts using Flexbox and Grid.
- Micro-animations and responsive transition state loops for visual feedback.

---

## 📁 Project Structure
```
├── index.html       # Primary SPA viewport markup & layout templates
├── styles.css       # Core styling, animations, themes, and layouts
├── app.js           # Main routing, state coordinator, grading logic, and controllers
├── crypto.js        # PBKDF2 key derivation & AES-GCM cryptography utilities
├── auth.js          # Credentials validator & auto-focus OTP MFA coordinator
├── monitor.js       # Fullscreen, tab switch, and focus tracking proctor monitor
└── README.md        # Documentation
```

---

## 🛠️ Running Locally

1. Clone this repository:
   ```bash
   git clone https://github.com/samyu24/Secure-Online-Examination-Platform.git
   ```
2. Navigate into the directory and serve using any local HTTP web server (e.g. Node.js `http-server`, Python `http.server`, or Live Server extension in VS Code):
   ```bash
   # Using Python
   python -m http.server 8080

   # Or using Node
   npx http-server -p 8080
   ```
3. Open **`http://localhost:8080`** in your browser.

### 🔐 Demo Credentials
- **Student Portal:** Email `student@secureexam.edu` | Password `student123`
- **Admin Portal:** Email `admin@secureexam.com` | Password `admin123`
