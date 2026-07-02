/**
 * Secure Exam Platform Main Coordinator
 * Integrates Auth, Crypto, Proctoring, and UI Routing.
 */

document.addEventListener("DOMContentLoaded", async () => {
    // Application state
    let state = {
        currentUser: null,
        exams: [],
        submissions: [],
        activeExam: null,
        activeExamQuestions: [],
        studentAnswers: {}, // questionIndex: answer
        currentQuestionIndex: 0,
        examTimerInterval: null,
        examTimeRemaining: 0, // seconds
        activeCiphertext: ""
    };

    // DOM Elements Cache
    const header = document.getElementById("main-header");
    const headerUsername = document.getElementById("header-username");
    const headerUserRole = document.getElementById("header-user-role");
    const headerProctorBadge = document.getElementById("header-proctor-badge");

    // Views
    const views = {
        login: document.getElementById("view-login"),
        otp: document.getElementById("view-otp"),
        studentDashboard: document.getElementById("view-student-dashboard"),
        adminDashboard: document.getElementById("view-admin-dashboard"),
        examBuilder: document.getElementById("view-exam-builder"),
        examRoom: document.getElementById("view-exam-room"),
        results: document.getElementById("view-results")
    };

    // Initialize application state
    await initAppState();

    // ----------------------------------------------------
    // 1. Initial State & Sample Data setup
    // ----------------------------------------------------
    async function initAppState(forceSeed = false) {
        // Load submissions from localStorage
        const storedSubmissions = localStorage.getItem("se_submissions");
        state.submissions = storedSubmissions ? JSON.parse(storedSubmissions) : [];

        // Load exams from localStorage
        const storedExams = localStorage.getItem("se_exams");
        if (storedExams && JSON.parse(storedExams).length > 0 && !forceSeed) {
            state.exams = JSON.parse(storedExams);
        } else {
            // Seed initial exams
            const initialExams = [
                {
                    id: "exam-crypto-101",
                    title: "Cryptography & Network Security",
                    duration: 15, // 15 mins
                    questionCount: 4,
                    passphrase: "SecureExamP@ss123",
                    encryptedContent: "" // will be encrypted below
                },
                {
                    id: "exam-cyber-audit",
                    title: "Cybersecurity Compliance & Auditing",
                    duration: 20, // 20 mins
                    questionCount: 3,
                    passphrase: "SecureExamP@ss123",
                    encryptedContent: "" // will be encrypted below
                }
            ];

            // Sample Questions for Exam 1
            const cryptoQuestions = [
                {
                    type: "mcq",
                    text: "Which of the following standards is a symmetric key cryptographic algorithm?",
                    options: ["RSA", "AES", "ECC", "Diffie-Hellman"],
                    correct: "AES",
                    points: 2
                },
                {
                    type: "tf",
                    text: "In public-key cryptography, the public key is used to decrypt messages.",
                    options: ["True", "False"],
                    correct: "False",
                    points: 1
                },
                {
                    type: "mcq",
                    text: "Which hashing algorithm is widely considered insecure today for cryptographic verification?",
                    options: ["SHA-256", "SHA-3", "MD5", "bcrypt"],
                    correct: "MD5",
                    points: 2
                },
                {
                    type: "text",
                    text: "Briefly explain the primary purpose of a salt in hashing algorithms like PBKDF2.",
                    correct: "To prevent precomputed hash attacks (like rainbow tables) by adding random characters before hashing.",
                    points: 5
                }
            ];

            // Sample Questions for Exam 2
            const cyberQuestions = [
                {
                    type: "mcq",
                    text: "Which security model focuses on confidentiality and prevents reading data from a higher security class?",
                    options: ["Bell-LaPadula Model", "Biba Integrity Model", "Clark-Wilson Model", "Brewer-Nash Model"],
                    correct: "Bell-LaPadula Model",
                    points: 3
                },
                {
                    type: "tf",
                    text: "MFA (Multi-factor authentication) requires elements from at least three different categories: something you know, something you have, or something you are.",
                    options: ["True", "False"],
                    correct: "False",
                    points: 2
                },
                {
                    type: "text",
                    text: "Describe the primary difference between a vulnerability assessment and penetration testing.",
                    correct: "Vulnerability assessment is finding known weaknesses, while penetration testing involves exploiting those weaknesses.",
                    points: 5
                }
            ];

            // Encrypt and store
            try {
                initialExams[0].encryptedContent = await CryptoEngine.encrypt(
                    JSON.stringify(cryptoQuestions),
                    initialExams[0].passphrase
                );
                initialExams[1].encryptedContent = await CryptoEngine.encrypt(
                    JSON.stringify(cyberQuestions),
                    initialExams[1].passphrase
                );
                
                state.exams = initialExams;
                localStorage.setItem("se_exams", JSON.stringify(state.exams));
            } catch (err) {
                console.error("Failed to seed encryption exams:", err);
            }
        }
    }

    // Show single view
    function showView(viewName) {
        // Hide all views
        Object.values(views).forEach(v => v.classList.add("hidden"));
        
        // Show target view
        if (views[viewName]) {
            views[viewName].classList.remove("hidden");
        }

        // Manage Header visibility
        if (viewName === "login" || viewName === "otp") {
            header.classList.add("hidden");
        } else {
            header.classList.remove("hidden");
            // Set Header Status
            if (state.currentUser) {
                headerUsername.textContent = state.currentUser.name;
                headerUserRole.textContent = state.currentUser.role === "admin" ? "Administrator" : "Student";
            }
        }
    }

    // Helper: Toast Notifications
    function showToast(message, type = "info") {
        const container = document.getElementById("toast-container");
        const toast = document.createElement("div");
        toast.className = `toast toast-${type}`;
        
        // Define appropriate SVG icon based on type
        let iconSvg = "";
        if (type === "success") {
            iconSvg = `<svg style="width: 20px; height: 20px;" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>`;
        } else if (type === "error") {
            iconSvg = `<svg style="width: 20px; height: 20px;" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z" /></svg>`;
        } else if (type === "warning") {
            iconSvg = `<svg style="width: 20px; height: 20px;" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" /></svg>`;
        } else {
            iconSvg = `<svg style="width: 20px; height: 20px;" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2.5"><path stroke-linecap="round" stroke-linejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 111.063.852l-.708 2.836a.75.75 0 001.063.852l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z" /></svg>`;
        }

        toast.innerHTML = `${iconSvg} <span>${message}</span>`;
        container.appendChild(toast);
        
        // Remove toast after 4 seconds
        setTimeout(() => {
            toast.style.animation = "slide-in-right 0.3s reverse forwards";
            setTimeout(() => toast.remove(), 300);
        }, 4000);
    }

    // ----------------------------------------------------
    // 2. Auth Actions (Login -> OTP -> Dashboard)
    // ----------------------------------------------------
    let pendingUser = null;

    // Login Form Submit handler
    const loginForm = document.getElementById("login-form");
    loginForm.addEventListener("submit", (e) => {
        e.preventDefault();
        const email = document.getElementById("login-email").value;
        const password = document.getElementById("login-password").value;
        const role = document.querySelector('input[name="login-role"]:checked').value;

        const authenticated = AuthModule.authenticateCredentials(email, password, role);
        if (authenticated) {
            pendingUser = authenticated;
            
            // Generate OTP & trigger notification
            const otpCode = AuthModule.generateOTP();
            document.getElementById("sms-otp-code").textContent = otpCode;
            document.getElementById("otp-message-text").innerHTML = `We sent a security OTP verification code to <strong>${authenticated.email}</strong>`;

            // Reset inputs & transition view
            showView("otp");
            showToast("MFA Authentication Code Dispatched", "success");

            // Setup OTP code inputs listener
            AuthModule.initOTPInputs("otp-inputs-wrapper", () => {
                // When 6 numbers are typed, auto-submit
                document.getElementById("btn-otp-submit").click();
            });
        } else {
            showToast("Invalid credentials. Try: student@secureexam.edu / student123", "error");
        }
    });

    // Verify OTP Code
    const otpForm = document.getElementById("otp-form");
    otpForm.addEventListener("submit", (e) => {
        e.preventDefault();
        
        // Gather digit values
        const otpInputs = document.querySelectorAll(".otp-input");
        const enteredOTP = Array.from(otpInputs).map(input => input.value).join('');

        if (AuthModule.verifyOTP(enteredOTP)) {
            // Success Auth
            state.currentUser = pendingUser;
            AuthModule.activeSession = pendingUser;
            pendingUser = null;

            showToast(`Welcome back, ${state.currentUser.name}!`, "success");

            // Route to dashboard
            if (state.currentUser.role === "admin") {
                showView("adminDashboard");
                initAdminDashboard();
            } else {
                showView("studentDashboard");
                initStudentDashboard();
            }
        } else {
            showToast("Security Verification Failed: Code Mismatch", "error");
            // Clear inputs
            otpInputs.forEach(i => { i.value = ''; });
            otpInputs[0].focus();
        }
    });

    // Resend OTP Code
    document.getElementById("btn-resend-otp").addEventListener("click", (e) => {
        e.preventDefault();
        const otpCode = AuthModule.generateOTP();
        document.getElementById("sms-otp-code").textContent = otpCode;
        showToast("New OTP security code generated", "info");
        
        const otpInputs = document.querySelectorAll(".otp-input");
        otpInputs.forEach(i => { i.value = ''; });
        otpInputs[0].focus();
    });

    // Return back to Login from OTP
    document.getElementById("btn-back-login").addEventListener("click", () => {
        pendingUser = null;
        AuthModule.logout();
        showView("login");
    });

    // Header Logout
    document.getElementById("btn-logout").addEventListener("click", () => {
        AuthModule.logout();
        state.currentUser = null;
        showToast("Logged out of secure session.", "info");
        showView("login");
    });

    // ----------------------------------------------------
    // 3. Student Dashboard Flow
    // ----------------------------------------------------
    function initStudentDashboard() {
        const studentExamsList = document.getElementById("student-exams-list");
        const studentHistoryTable = document.getElementById("student-history-table");

        // Set student profile info
        document.getElementById("student-avatar").textContent = state.currentUser.name.charAt(0).toUpperCase();
        document.getElementById("student-name").textContent = state.currentUser.name;
        document.getElementById("student-email").textContent = state.currentUser.email;

        // Render Available Exams
        studentExamsList.innerHTML = "";
        
        state.exams.forEach(exam => {
            // Check if user has already attempted this exam
            const priorAttempt = state.submissions.find(
                s => s.examId === exam.id && s.studentEmail === state.currentUser.email
            );

            const card = document.createElement("div");
            card.className = `exam-card ${priorAttempt ? 'completed' : ''}`;

            let actionButton = "";
            if (priorAttempt) {
                actionButton = `<span class="score-badge ${priorAttempt.gradePercent < 50 ? 'failed' : ''}">Score: ${priorAttempt.score} / ${priorAttempt.maxScore} (${priorAttempt.gradePercent}%)</span>`;
            } else {
                actionButton = `<button class="btn btn-primary btn-start-exam-trigger" style="width: auto; padding: 0.5rem 1rem;" data-id="${exam.id}">Start Secure Exam</button>`;
            }

            card.innerHTML = `
                <div class="exam-card-title">${exam.title}</div>
                <div class="exam-meta">
                    <div class="exam-meta-item">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        <span>${exam.duration} Minutes</span>
                    </div>
                    <div class="exam-meta-item">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.03 0 1.9.693 2.166 1.638m-7.377 0A48.536 48.536 0 0112 3m0 0c2.917 0 5.747.294 8.5.862m-21 1.402L16.5 21.75" /></svg>
                        <span>${exam.questionCount} Questions</span>
                    </div>
                    <div class="exam-meta-item">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
                        <span style="color: var(--accent); font-weight: 500;">E2EE Secured</span>
                    </div>
                </div>
                <div class="exam-card-footer">
                    <span>${priorAttempt ? 'Status: Graded' : 'Status: Ready'}</span>
                    ${actionButton}
                </div>
            `;
            studentExamsList.appendChild(card);
        });

        // Set action triggers
        document.querySelectorAll(".btn-start-exam-trigger").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const examId = e.target.getAttribute("data-id");
                const exam = state.exams.find(ex => ex.id === examId);
                openFullscreenSecureOverlay(exam);
            });
        });

        // Render Student Submission History Table
        studentHistoryTable.innerHTML = "";
        
        const mySubmissions = state.submissions.filter(s => s.studentEmail === state.currentUser.email);
        if (mySubmissions.length === 0) {
            studentHistoryTable.innerHTML = `<tr><td colspan="5" style="text-align: center; color: var(--text-muted);">No exam history found. Attempt an exam to log submissions.</td></tr>`;
        } else {
            mySubmissions.forEach(sub => {
                const tr = document.createElement("tr");
                const integrityClass = sub.violationsCount > 0 ? "score-badge failed" : "score-badge";
                tr.innerHTML = `
                    <td style="font-weight: 600;">${sub.examTitle}</td>
                    <td>${sub.timestamp}</td>
                    <td>${sub.score} / ${sub.maxScore} (${sub.gradePercent}%)</td>
                    <td>
                        <span class="${integrityClass}">
                            ${sub.violationsCount > 0 ? `Flagged (${sub.violationsCount} violations)` : 'Clean'}
                        </span>
                    </td>
                    <td>
                        <button class="btn btn-secondary btn-view-my-result" style="width: auto; padding: 0.35rem 0.75rem; font-size: 0.8rem;" data-sub-id="${sub.id}">
                            View Gradesheet
                        </button>
                    </td>
                `;
                studentHistoryTable.appendChild(tr);
            });

            document.querySelectorAll(".btn-view-my-result").forEach(btn => {
                btn.addEventListener("click", (e) => {
                    const subId = e.target.getAttribute("data-sub-id");
                    const sub = state.submissions.find(s => s.id === subId);
                    showSubmissionResults(sub);
                });
            });
        }
    }

    // ----------------------------------------------------
    // 4. Secure Proctoring Overlay & Start Exam
    // ----------------------------------------------------
    let examPassphraseInput = "";

    function openFullscreenSecureOverlay(exam) {
        state.activeExam = exam;
        
        const overlay = document.getElementById("fullscreen-overlay");
        overlay.classList.remove("hidden");
    }

    document.getElementById("btn-abort-secure-exam").addEventListener("click", () => {
        document.getElementById("fullscreen-overlay").classList.add("hidden");
        state.activeExam = null;
    });

    document.getElementById("btn-enter-secure-exam").addEventListener("click", async () => {
        if (!state.activeExam) return;

        // Hide overlay
        document.getElementById("fullscreen-overlay").classList.add("hidden");

        // Enforce Fullscreen
        ProctorMonitor.enterFullscreen();

        // Initialize exam variables
        state.studentAnswers = {};
        state.currentQuestionIndex = 0;
        state.examTimeRemaining = state.activeExam.duration * 60; // to seconds

        // Setup Decryption pipeline visuals
        document.getElementById("exam-crypto-ciphertext-preview").textContent = state.activeExam.encryptedContent;
        
        try {
            // Attempt Decrypt
            const decryptedString = await CryptoEngine.decrypt(
                state.activeExam.encryptedContent,
                state.activeExam.passphrase
            );
            
            state.activeExamQuestions = JSON.parse(decryptedString);

            // Display plain text in visualizer
            document.getElementById("exam-crypto-plaintext-preview").textContent = JSON.stringify(state.activeExamQuestions, null, 2);

            // Start Proctor Monitor
            ProctorMonitor.start({
                onViolation: handleExamViolation,
                onLimitExceeded: handleExamLimitExceeded,
                onStateChange: handleProctorStateChange
            });

            // Start Countdown Timer
            startExamTimer();

            // Render view
            showView("examRoom");
            renderExamQuestion();
            renderQuestionNavGrid();
            updateExamRoomStats();

            showToast("Secure exam environment initialized successfully", "success");
        } catch (err) {
            showToast("Cryptographic decryption failed! Invalid key configuration.", "error");
            console.error(err);
        }
    });

    // Handle single violations (tab switch, blur, exiting fullscreen)
    function handleExamViolation(type, count) {
        document.getElementById("exam-tab-switches-lbl").textContent = ProctorMonitor.tabSwitchCount;
        document.getElementById("exam-blur-lbl").textContent = ProctorMonitor.blurCount;
        
        const indicator = document.getElementById("proctor-indicator");
        indicator.className = "proctor-status-indicator violated";
        document.getElementById("proctor-indicator-text").textContent = "Violation Logged!";

        // Show violation modal warning
        document.getElementById("warning-modal-count-lbl").textContent = `Warning ${count} of ${ProctorMonitor.maxViolations}`;
        
        let warningMessage = "We detected a focus change or tab switch. This behavior is prohibited.";
        if (type === "Fullscreen Exited") {
            warningMessage = "You have exited fullscreen secure monitoring. Exiting fullscreen is a security violation.";
        }
        document.getElementById("warning-modal-text").textContent = warningMessage;

        document.getElementById("warning-modal").classList.remove("hidden");
    }

    // Violation modal acknowledgement
    document.getElementById("btn-warning-modal-ack").addEventListener("click", () => {
        document.getElementById("warning-modal").classList.add("hidden");
        
        // Re-enforce proctor active look
        const indicator = document.getElementById("proctor-indicator");
        indicator.className = "proctor-status-indicator";
        document.getElementById("proctor-indicator-text").textContent = "System Monitoring Active";

        // Re-request Fullscreen if not present
        if (!document.fullscreenElement) {
            ProctorMonitor.enterFullscreen();
        }
    });

    // Exceeded violations threshold
    function handleExamLimitExceeded(totalCount) {
        document.getElementById("warning-modal").classList.add("hidden");
        showToast("Exam terminated automatically due to security policy violations.", "error");
        submitExamAnswers(true); // submit with flag status
    }

    // Callback on Proctor status toggle
    function handleProctorStateChange(isActive) {
        const badge = document.getElementById("header-proctor-badge");
        if (isActive) {
            badge.classList.remove("hidden");
        } else {
            badge.classList.add("hidden");
        }
    }

    // Countdown Timer logic
    function startExamTimer() {
        if (state.examTimerInterval) clearInterval(state.examTimerInterval);

        const updateTimerLabel = () => {
            const minutes = Math.floor(state.examTimeRemaining / 60);
            const seconds = state.examTimeRemaining % 60;
            document.getElementById("exam-timer-lbl").textContent = 
                `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
        };

        updateTimerLabel();

        state.examTimerInterval = setInterval(() => {
            state.examTimeRemaining--;
            updateTimerLabel();

            if (state.examTimeRemaining <= 0) {
                clearInterval(state.examTimerInterval);
                showToast("Time expired! Automatically submitting answers.", "warning");
                submitExamAnswers(false);
            }
        }, 1000);
    }

    // ----------------------------------------------------
    // 5. Exam Room Rendering & Navigation
    // ----------------------------------------------------
    function renderExamQuestion() {
        const question = state.activeExamQuestions[state.currentQuestionIndex];
        if (!question) return;

        // Label update
        document.getElementById("exam-question-number-lbl").textContent = `Question ${state.currentQuestionIndex + 1} of ${state.activeExamQuestions.length}`;
        document.getElementById("exam-points-lbl").textContent = `${question.points} Points`;
        document.getElementById("exam-question-text-lbl").textContent = question.text;

        const optionsContainer = document.getElementById("exam-options-container");
        optionsContainer.innerHTML = "";

        // Render answers UI based on type
        if (question.type === "mcq" || question.type === "tf") {
            const list = document.createElement("div");
            list.className = "options-list";

            question.options.forEach((opt, idx) => {
                const label = document.createElement("label");
                label.className = "option-item";

                const isChecked = state.studentAnswers[state.currentQuestionIndex] === opt;

                label.innerHTML = `
                    <input type="radio" name="exam-question-choice" value="${opt}" ${isChecked ? 'checked' : ''}>
                    <div class="option-label">
                        <div class="option-circle"></div>
                        <span>${opt}</span>
                    </div>
                `;

                // Handle check event
                label.querySelector('input').addEventListener("change", (e) => {
                    state.studentAnswers[state.currentQuestionIndex] = e.target.value;
                    renderQuestionNavGrid(); // Update status indicator
                });

                list.appendChild(label);
            });
            optionsContainer.appendChild(list);
        } else if (question.type === "text") {
            const textarea = document.createElement("textarea");
            textarea.className = "text-answer-textarea";
            textarea.placeholder = "Type your comprehensive answer here...";
            textarea.value = state.studentAnswers[state.currentQuestionIndex] || "";

            textarea.addEventListener("input", (e) => {
                state.studentAnswers[state.currentQuestionIndex] = e.target.value;
                renderQuestionNavGrid(); // Update status indicator
            });

            optionsContainer.appendChild(textarea);
        }
    }

    function renderQuestionNavGrid() {
        const navGrid = document.getElementById("exam-question-nav-grid");
        navGrid.innerHTML = "";

        state.activeExamQuestions.forEach((_, idx) => {
            const btn = document.createElement("button");
            btn.className = "question-nav-btn";
            
            // Check active state
            if (idx === state.currentQuestionIndex) btn.classList.add("active");
            
            // Check if answered
            const hasAnswer = state.studentAnswers[idx] !== undefined && state.studentAnswers[idx].trim() !== "";
            if (hasAnswer) btn.classList.add("answered");

            btn.textContent = idx + 1;
            btn.addEventListener("click", () => {
                state.currentQuestionIndex = idx;
                renderExamQuestion();
                renderQuestionNavGrid();
            });

            navGrid.appendChild(btn);
        });
    }

    function updateExamRoomStats() {
        document.getElementById("exam-tab-switches-lbl").textContent = ProctorMonitor.tabSwitchCount;
        document.getElementById("exam-blur-lbl").textContent = ProctorMonitor.blurCount;
        document.getElementById("exam-policy-lbl").textContent = "Strict Lockdown";
    }

    // Prev / Next hooks
    document.getElementById("btn-exam-prev").addEventListener("click", () => {
        if (state.currentQuestionIndex > 0) {
            state.currentQuestionIndex--;
            renderExamQuestion();
            renderQuestionNavGrid();
        }
    });

    document.getElementById("btn-exam-next").addEventListener("click", () => {
        if (state.currentQuestionIndex < state.activeExamQuestions.length - 1) {
            state.currentQuestionIndex++;
            renderExamQuestion();
            renderQuestionNavGrid();
        }
    });

    // Finalize exam submission trigger
    document.getElementById("btn-submit-exam").addEventListener("click", () => {
        const uncompleted = state.activeExamQuestions.filter((_, idx) => {
            return state.studentAnswers[idx] === undefined || state.studentAnswers[idx].trim() === "";
        });

        let confirmMsg = "Are you sure you want to finalize and submit your exam answers? You cannot change them after submission.";
        if (uncompleted.length > 0) {
            confirmMsg = `You have ${uncompleted.length} unanswered questions. Submit anyway?`;
        }

        if (confirm(confirmMsg)) {
            submitExamAnswers(false);
        }
    });

    // ----------------------------------------------------
    // 6. Exam submission & grading processing
    // ----------------------------------------------------
    async function submitExamAnswers(forcedTermination = false) {
        // Stop Proctoring Monitor
        ProctorMonitor.stop();
        if (state.examTimerInterval) clearInterval(state.examTimerInterval);

        // Grade objective questions
        let score = 0;
        let maxScore = 0;

        state.activeExamQuestions.forEach((q, idx) => {
            maxScore += q.points;
            const answer = state.studentAnswers[idx] || "";

            if (q.type === "mcq" || q.type === "tf") {
                if (answer.trim().toLowerCase() === q.correct.trim().toLowerCase()) {
                    score += q.points;
                }
            } else if (q.type === "text") {
                // Mock text evaluation: if length > 15 chars, award full score. Otherwise partially award or zero.
                if (answer.trim().length > 20) {
                    score += q.points;
                } else if (answer.trim().length > 5) {
                    score += Math.round(q.points / 2);
                }
            }
        });

        const gradePercent = maxScore > 0 ? Math.round((score / maxScore) * 100) : 0;
        
        // Assemble student payload
        const submissionPayload = {
            examId: state.activeExam.id,
            examTitle: state.activeExam.title,
            studentEmail: state.currentUser.email,
            studentName: state.currentUser.name,
            answers: state.studentAnswers,
            score,
            maxScore,
            gradePercent,
            violationsCount: ProctorMonitor.totalViolations,
            tabSwitches: ProctorMonitor.tabSwitchCount,
            blurs: ProctorMonitor.blurCount,
            securityLogs: ProctorMonitor.logs,
            forced: forcedTermination,
            timestamp: new Date().toLocaleString()
        };

        try {
            // Encrypt response payload to simulate client E2EE submission to DB
            const encryptedResponse = await CryptoEngine.encrypt(
                JSON.stringify(submissionPayload),
                state.activeExam.passphrase
            );

            // Create record
            const submissionRecord = {
                id: `submission-${Date.now()}`,
                examId: state.activeExam.id,
                examTitle: state.activeExam.title,
                studentEmail: state.currentUser.email,
                studentName: state.currentUser.name,
                score,
                maxScore,
                gradePercent,
                violationsCount: ProctorMonitor.totalViolations,
                tabSwitches: ProctorMonitor.tabSwitchCount,
                blurs: ProctorMonitor.blurCount,
                securityLogs: ProctorMonitor.logs,
                forced: forcedTermination,
                timestamp: submissionPayload.timestamp,
                encryptedPayload: encryptedResponse // E2EE proof
            };

            // Store in state & localStorage
            state.submissions.push(submissionRecord);
            localStorage.setItem("se_submissions", JSON.stringify(state.submissions));

            // Populate view results
            showSubmissionResults(submissionRecord);
        } catch (err) {
            showToast("Security Submission Error: Encrypted envelope creation failed.", "error");
            console.error(err);
        }
    }

    function showSubmissionResults(sub) {
        document.getElementById("result-score-val").textContent = `${sub.gradePercent}%`;
        document.getElementById("result-score-max-lbl").textContent = `Score: ${sub.score} / ${sub.maxScore} Points`;
        
        const circle = document.getElementById("result-circle");
        if (sub.gradePercent >= 50) {
            circle.className = "result-score-circle";
        } else {
            circle.className = "result-score-circle failed";
        }

        // Integrity Badge evaluation
        const integrityVal = document.getElementById("result-integrity-status");
        if (sub.violationsCount === 0) {
            integrityVal.textContent = "PASSED (CLEAN)";
            integrityVal.className = "result-stat-box-val success";
        } else if (sub.violationsCount < 3) {
            integrityVal.textContent = `REVIEW REQUIRED`;
            integrityVal.className = "result-stat-box-val warning";
        } else {
            integrityVal.textContent = "FLAGGED (SUSPICIOUS)";
            integrityVal.className = "result-stat-box-val danger";
        }

        document.getElementById("result-tab-switches").textContent = sub.tabSwitches;
        document.getElementById("result-blurs").textContent = sub.blurs;
        document.getElementById("result-crypto-ciphertext").textContent = sub.encryptedPayload;

        showView("results");
        showToast("Exam submission saved & encrypted.", "success");
    }

    document.getElementById("btn-result-back-dashboard").addEventListener("click", () => {
        showView("studentDashboard");
        initStudentDashboard();
    });

    // ----------------------------------------------------
    // 7. Admin Dashboard & Log Viewing
    // ----------------------------------------------------
    function initAdminDashboard() {
        const adminExamsList = document.getElementById("admin-exams-list");
        
        // Populate profile info
        document.getElementById("admin-avatar").textContent = state.currentUser.name.charAt(0).toUpperCase();
        document.getElementById("admin-name").textContent = state.currentUser.name;
        document.getElementById("admin-email").textContent = state.currentUser.email;

        // Active Tabs Handling
        const tabExams = document.getElementById("admin-nav-exams");
        const tabLogs = document.getElementById("admin-nav-logs");

        tabExams.addEventListener("click", () => {
            tabExams.classList.add("active");
            tabLogs.classList.remove("active");
            document.getElementById("admin-tab-exams-content").classList.remove("hidden");
            document.getElementById("admin-tab-logs-content").classList.add("hidden");
            renderAdminExamsList();
        });

        tabLogs.addEventListener("click", () => {
            tabLogs.classList.add("active");
            tabExams.classList.remove("active");
            document.getElementById("admin-tab-logs-content").classList.remove("hidden");
            document.getElementById("admin-tab-exams-content").classList.add("hidden");
            renderAdminSecurityLogs();
        });

        renderAdminExamsList();
    }

    function renderAdminExamsList() {
        const list = document.getElementById("admin-exams-list");
        list.innerHTML = "";

        state.exams.forEach(exam => {
            const card = document.createElement("div");
            card.className = "exam-card";
            card.innerHTML = `
                <div class="exam-card-title">${exam.title}</div>
                <div class="exam-meta">
                    <div class="exam-meta-item">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>
                        <span>${exam.duration} mins</span>
                    </div>
                    <div class="exam-meta-item">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12h3.75M9 15h3.75M9 18h3.75m3 .75H18a2.25 2.25 0 002.25-2.25V6.108c0-1.135-.845-2.098-1.976-2.192a48.424 48.424 0 00-1.123-.08m-5.801 0c-.065.21-.1.433-.1.664 0 .414.336.75.75.75h4.5a.75.75 0 00.75-.75 2.25 2.25 0 00-.1-.664m-5.8 0A2.251 2.251 0 0113.5 2.25H15c1.03 0 1.9.693 2.166 1.638m-7.377 0A48.536 48.536 0 0112 3m0 0c2.917 0 5.747.294 8.5.862m-21 1.402L16.5 21.75" /></svg>
                        <span>${exam.questionCount} Questions</span>
                    </div>
                    <div class="exam-meta-item">
                        <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M16.5 10.5V6.75a4.5 4.5 0 10-9 0v3.75m-.75 11.25h10.5a2.25 2.25 0 002.25-2.25v-6.75a2.25 2.25 0 00-2.25-2.25H6.75a2.25 2.25 0 00-2.25 2.25v6.75a2.25 2.25 0 002.25 2.25z" /></svg>
                        <span style="color: var(--accent); font-weight: 500;">AES Encrypted</span>
                    </div>
                </div>
                <div class="exam-card-footer">
                    <span style="font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-muted);">Key: ${exam.passphrase.substring(0, 8)}...</span>
                    <button class="btn btn-secondary btn-delete-exam" style="width: auto; padding: 0.35rem 0.75rem; color: var(--danger); border-color: rgba(239, 68, 68, 0.2);" data-id="${exam.id}">
                        Delete
                    </button>
                </div>
            `;
            list.appendChild(card);
        });

        // Set delete handles
        document.querySelectorAll(".btn-delete-exam").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const examId = e.target.getAttribute("data-id");
                if (confirm("Are you sure you want to delete this exam? This will remove it from available listings.")) {
                    state.exams = state.exams.filter(ex => ex.id !== examId);
                    localStorage.setItem("se_exams", JSON.stringify(state.exams));
                    showToast("Exam configuration deleted.", "info");
                    renderAdminExamsList();
                }
            });
        });
    }

    function renderAdminSecurityLogs() {
        const table = document.getElementById("admin-audit-table");
        table.innerHTML = "";

        if (state.submissions.length === 0) {
            table.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-muted);">No student submission sessions recorded yet.</td></tr>`;
            return;
        }

        state.submissions.forEach(sub => {
            const tr = document.createElement("tr");

            // Evaluate flag status
            let flagBadge = "";
            if (sub.violationsCount === 0) {
                flagBadge = `<span class="badge" style="background: rgba(16, 185, 129, 0.15); color: var(--success);">Clean</span>`;
            } else if (sub.violationsCount < 3) {
                flagBadge = `<span class="badge" style="background: rgba(245, 158, 11, 0.15); color: var(--warning);">Suspicious</span>`;
            } else {
                flagBadge = `<span class="badge" style="background: rgba(239, 68, 68, 0.15); color: var(--danger); animation: heartbeat 2s infinite;">Flagged (High Risk)</span>`;
            }

            tr.innerHTML = `
                <td>
                    <div style="font-weight: 600;">${sub.studentName}</div>
                    <div style="font-size: 0.75rem; color: var(--text-muted);">${sub.studentEmail}</div>
                </td>
                <td>${sub.examTitle}</td>
                <td><strong>${sub.score} / ${sub.maxScore}</strong> (${sub.gradePercent}%)</td>
                <td>
                    <div style="font-size: 0.85rem;">Tab switches: <strong>${sub.tabSwitches}</strong></div>
                    <div style="font-size: 0.85rem;">Window blurs: <strong>${sub.blurs}</strong></div>
                </td>
                <td>${flagBadge}</td>
                <td>
                    <button class="btn btn-secondary btn-audit-logs-view" style="width: auto; padding: 0.35rem 0.75rem; font-size: 0.8rem;" data-id="${sub.id}">
                        View Audit Log
                    </button>
                </td>
            `;

            table.appendChild(tr);
        });

        // Set action handles
        document.querySelectorAll(".btn-audit-logs-view").forEach(btn => {
            btn.addEventListener("click", (e) => {
                const subId = e.target.getAttribute("data-id");
                const sub = state.submissions.find(s => s.id === subId);
                openSecurityLogDetailsModal(sub);
            });
        });
    }

    // Modal display for detailed logs
    function openSecurityLogDetailsModal(sub) {
        document.getElementById("admin-log-modal-title").textContent = `Proctor Audit: ${sub.studentName}`;
        document.getElementById("admin-log-modal-subtitle").textContent = `${sub.examTitle} • Attempted ${sub.timestamp}`;
        
        const wrapper = document.getElementById("admin-log-modal-content");
        wrapper.innerHTML = "";

        if (!sub.securityLogs || sub.securityLogs.length === 0) {
            wrapper.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 2rem 0;">No security monitoring events recorded.</div>`;
        } else {
            sub.securityLogs.forEach(log => {
                const row = document.createElement("div");
                row.style.background = "rgba(17, 24, 39, 0.4)";
                row.style.border = "1px solid var(--border-color)";
                row.style.borderRadius = "var(--radius-sm)";
                row.style.padding = "0.75rem 1rem";
                row.style.display = "flex";
                row.style.flexDirection = "column";
                row.style.gap = "0.25rem";

                let typeColor = "var(--primary)";
                if (log.type.includes("Switched") || log.type.includes("Blurred")) typeColor = "var(--warning)";
                if (log.type.includes("Exited") || log.type.includes("Terminated")) typeColor = "var(--danger)";
                if (log.type.includes("Started")) typeColor = "var(--success)";

                row.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: center;">
                        <span style="font-weight: 700; color: ${typeColor}; font-size: 0.9rem;">${log.type}</span>
                        <span style="font-family: var(--font-mono); font-size: 0.75rem; color: var(--text-muted);">${log.timestamp}</span>
                    </div>
                    <div style="font-size: 0.85rem; color: var(--text-secondary);">${log.description}</div>
                `;
                wrapper.appendChild(row);
            });
        }

        document.getElementById("admin-log-modal").classList.remove("hidden");
    }

    document.getElementById("btn-close-log-modal").addEventListener("click", () => {
        document.getElementById("admin-log-modal").classList.add("hidden");
    });

    // ----------------------------------------------------
    // 8. Admin Exam Builder
    // ----------------------------------------------------
    let builderQuestions = [];

    // Restore default exams trigger
    document.getElementById("btn-restore-default-exams").addEventListener("click", async () => {
        if (confirm("Are you sure you want to restore the default exams? This will restore the pre-encrypted 'Cryptography' and 'Cybersecurity' papers.")) {
            await initAppState(true);
            renderAdminExamsList();
            showToast("Default exams successfully restored!", "success");
        }
    });

    // Trigger exam builder screen
    document.getElementById("btn-create-exam-trigger").addEventListener("click", () => {
        // Reset inputs
        document.getElementById("builder-title").value = "";
        document.getElementById("builder-duration").value = "30";
        document.getElementById("builder-passphrase").value = "SecureExamP@ss123";
        
        builderQuestions = [];
        
        // Add one initial empty question block
        addQuestionToBuilder();

        updateBuilderSandboxCryptoPreview();
        showView("examBuilder");
    });

    document.getElementById("btn-cancel-builder").addEventListener("click", () => {
        showView("adminDashboard");
        initAdminDashboard();
    });

    // Add a question block to builder
    document.getElementById("btn-builder-add-question").addEventListener("click", () => {
        addQuestionToBuilder();
    });

    function addQuestionToBuilder() {
        const id = `q-${Date.now()}`;
        const newQuestion = {
            id,
            type: "mcq",
            text: "",
            options: ["", ""],
            correct: "",
            points: 2
        };

        builderQuestions.push(newQuestion);
        renderQuestionBuilderList();
        updateBuilderSandboxCryptoPreview();
    }

    function removeQuestionFromBuilder(id) {
        builderQuestions = builderQuestions.filter(q => q.id !== id);
        renderQuestionBuilderList();
        updateBuilderSandboxCryptoPreview();
    }

    function renderQuestionBuilderList() {
        const wrapper = document.getElementById("builder-questions-wrapper");
        wrapper.innerHTML = "";

        if (builderQuestions.length === 0) {
            wrapper.innerHTML = `<div style="text-align: center; color: var(--text-muted); padding: 2rem 0;">No questions added yet. Click the button below to add a question block.</div>`;
            return;
        }

        builderQuestions.forEach((q, idx) => {
            const card = document.createElement("div");
            card.className = "question-builder-item";
            
            card.innerHTML = `
                <button class="btn-remove-question" data-q-id="${q.id}">
                    <svg viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2">
                        <path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                    </svg>
                </button>
                <div style="font-weight: 700; font-size: 0.9rem; color: var(--primary); margin-bottom: 1rem; text-transform: uppercase;">
                    Question Block #${idx + 1}
                </div>

                <div class="form-group">
                    <label class="form-label">Question Text</label>
                    <input type="text" class="form-input b-q-text" value="${q.text}" placeholder="Write the question prompt here...">
                </div>

                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1rem;">
                    <div class="form-group" style="margin-bottom: 0;">
                        <label class="form-label">Question Type</label>
                        <select class="form-input b-q-type" style="height: 40px; padding: 0.5rem 1rem;">
                            <option value="mcq" ${q.type === 'mcq' ? 'selected' : ''}>Multiple Choice (MCQ)</option>
                            <option value="tf" ${q.type === 'tf' ? 'selected' : ''}>True / False</option>
                            <option value="text" ${q.type === 'text' ? 'selected' : ''}>Written Text Response</option>
                        </select>
                    </div>
                    <div class="form-group" style="margin-bottom: 0;">
                        <label class="form-label">Points Weight</label>
                        <input type="number" class="form-input b-q-points" min="1" max="20" value="${q.points}">
                    </div>
                </div>

                <div class="b-options-section ${q.type === 'text' ? 'hidden' : ''}">
                    <label class="form-label">Answer Choices</label>
                    <div class="b-options-list-wrapper" style="display: flex; flex-direction: column; gap: 0.5rem; margin-bottom: 1rem;">
                        <!-- Render choice inputs -->
                    </div>
                    <button class="btn btn-secondary btn-b-add-choice" style="width: auto; padding: 0.35rem 0.75rem; font-size: 0.8rem; margin-bottom: 1rem;">
                        + Add Choice Option
                    </button>
                </div>

                <div class="form-group" style="margin-bottom: 0;">
                    <label class="form-label">Correct Answer</label>
                    <div class="b-correct-answer-wrapper">
                        <!-- Correct answer select dropdown or input -->
                    </div>
                </div>
            `;

            // Setup Options
            const optionsWrapper = card.querySelector(".b-options-list-wrapper");
            const correctWrapper = card.querySelector(".b-correct-answer-wrapper");
            const btnAddChoice = card.querySelector(".btn-b-add-choice");

            // Function to render choices and matching correct answer dropdown
            const renderChoicesInputs = () => {
                optionsWrapper.innerHTML = "";
                
                if (q.type === "tf") {
                    q.options = ["True", "False"];
                }

                q.options.forEach((opt, oIdx) => {
                    const div = document.createElement("div");
                    div.style.display = "flex";
                    div.style.gap = "0.5rem";
                    div.innerHTML = `
                        <input type="text" class="form-input b-q-choice-input" style="flex: 1;" value="${opt}" placeholder="Choice ${oIdx + 1}" ${q.type === 'tf' ? 'readonly' : ''}>
                        ${q.type !== 'tf' ? `
                            <button class="btn btn-secondary btn-b-remove-choice" style="width: auto; padding: 0; width: 40px; color: var(--danger); border-color: transparent;">
                                <svg style="width: 18px; height: 18px;" viewBox="0 0 24 24" stroke="currentColor" fill="none" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 12h-15" /></svg>
                            </button>
                        ` : ''}
                    `;

                    // Updates choices array on type
                    div.querySelector(".b-q-choice-input").addEventListener("input", (e) => {
                        q.options[oIdx] = e.target.value;
                        renderCorrectSelect();
                        updateBuilderSandboxCryptoPreview();
                    });

                    // Remove choice option
                    if (q.type !== 'tf') {
                        div.querySelector(".btn-b-remove-choice").addEventListener("click", () => {
                            q.options.splice(oIdx, 1);
                            renderChoicesInputs();
                            renderCorrectSelect();
                            updateBuilderSandboxCryptoPreview();
                        });
                    }

                    optionsWrapper.appendChild(div);
                });
            };

            const renderCorrectSelect = () => {
                correctWrapper.innerHTML = "";
                if (q.type === "mcq" || q.type === "tf") {
                    const select = document.createElement("select");
                    select.className = "form-input b-q-correct-select";
                    select.style.height = "40px";
                    select.style.padding = "0.5rem 1rem";
                    
                    select.innerHTML = `<option value="">-- Choose Correct Option --</option>`;
                    q.options.forEach(opt => {
                        if (opt.trim() !== "") {
                            select.innerHTML += `<option value="${opt}" ${q.correct === opt ? 'selected' : ''}>${opt}</option>`;
                        }
                    });

                    select.addEventListener("change", (e) => {
                        q.correct = e.target.value;
                        updateBuilderSandboxCryptoPreview();
                    });
                    correctWrapper.appendChild(select);
                } else {
                    const input = document.createElement("input");
                    input.className = "form-input b-q-correct-text";
                    input.type = "text";
                    input.value = q.correct;
                    input.placeholder = "Enter evaluation keyword criteria (e.g. key terms required)...";

                    input.addEventListener("input", (e) => {
                        q.correct = e.target.value;
                        updateBuilderSandboxCryptoPreview();
                    });
                    correctWrapper.appendChild(input);
                }
            };

            renderChoicesInputs();
            renderCorrectSelect();

            // Add Choice event
            if (btnAddChoice) {
                btnAddChoice.addEventListener("click", () => {
                    q.options.push("");
                    renderChoicesInputs();
                    renderCorrectSelect();
                    updateBuilderSandboxCryptoPreview();
                });
            }

            // Question Text change handle
            card.querySelector(".b-q-text").addEventListener("input", (e) => {
                q.text = e.target.value;
                updateBuilderSandboxCryptoPreview();
            });

            // Question Points change handle
            card.querySelector(".b-q-points").addEventListener("input", (e) => {
                q.points = parseInt(e.target.value) || 1;
                updateBuilderSandboxCryptoPreview();
            });

            // Type Change handle
            card.querySelector(".b-q-type").addEventListener("change", (e) => {
                q.type = e.target.value;
                if (q.type === "mcq") {
                    q.options = ["Option A", "Option B"];
                    q.correct = "";
                } else if (q.type === "tf") {
                    q.options = ["True", "False"];
                    q.correct = "";
                } else {
                    q.options = [];
                    q.correct = "";
                }
                renderQuestionBuilderList(); // Re-render card
                updateBuilderSandboxCryptoPreview();
            });

            // Remove question block event
            card.querySelector(".btn-remove-question").addEventListener("click", () => {
                removeQuestionFromBuilder(q.id);
            });

            wrapper.appendChild(card);
        });
    }

    // Dynamic builder visualizer encryption sandbox updates
    async function updateBuilderSandboxCryptoPreview() {
        const cleanedQuestions = builderQuestions.map(q => {
            const item = {
                type: q.type,
                text: q.text,
                points: q.points,
                correct: q.correct
            };
            if (q.type !== "text") {
                item.options = q.options.filter(o => o.trim() !== "");
            }
            return item;
        });

        const plaintextJson = JSON.stringify(cleanedQuestions, null, 2);
        document.getElementById("crypto-plaintext-sandbox").textContent = plaintextJson;

        const passphrase = document.getElementById("builder-passphrase").value;
        if (passphrase.trim() === "" || cleanedQuestions.length === 0) {
            document.getElementById("crypto-ciphertext-sandbox").textContent = "Encryption key details empty...";
            return;
        }

        try {
            const encrypted = await CryptoEngine.encrypt(plaintextJson, passphrase);
            document.getElementById("crypto-ciphertext-sandbox").textContent = encrypted;
        } catch (err) {
            document.getElementById("crypto-ciphertext-sandbox").textContent = `Encryption error: ${err.message}`;
        }
    }

    // Add immediate re-calculation on passphrase change
    document.getElementById("builder-passphrase").addEventListener("input", updateBuilderSandboxCryptoPreview);

    // Save exam button handler
    document.getElementById("btn-save-exam").addEventListener("click", async () => {
        const title = document.getElementById("builder-title").value.trim();
        const duration = parseInt(document.getElementById("builder-duration").value) || 30;
        const passphrase = document.getElementById("builder-passphrase").value.trim();

        if (title === "") {
            showToast("Please provide an Exam Title.", "warning");
            return;
        }
        if (passphrase === "") {
            showToast("Please provide an Encryption Passphrase.", "warning");
            return;
        }
        if (builderQuestions.length === 0) {
            showToast("Please add at least one question block.", "warning");
            return;
        }

        // Validate individual questions inputs
        let valid = true;
        builderQuestions.forEach((q, idx) => {
            if (q.text.trim() === "") {
                showToast(`Question #${idx + 1} text is empty.`, "warning");
                valid = false;
            }
            if ((q.type === "mcq" || q.type === "tf") && q.correct === "") {
                showToast(`Please choose correct answer choice for Question #${idx + 1}.`, "warning");
                valid = false;
            }
        });

        if (!valid) return;

        // Clean & serialize questions
        const questionsPayload = builderQuestions.map(q => {
            const item = {
                type: q.type,
                text: q.text,
                points: q.points,
                correct: q.correct
            };
            if (q.type !== "text") {
                item.options = q.options.filter(o => o.trim() !== "");
            }
            return item;
        });

        try {
            // Perform actual AES encryption
            const encryptedStr = await CryptoEngine.encrypt(
                JSON.stringify(questionsPayload),
                passphrase
            );

            // Assemble exam object
            const newExam = {
                id: `exam-${Date.now()}`,
                title: title,
                duration: duration,
                questionCount: questionsPayload.length,
                passphrase: passphrase,
                encryptedContent: encryptedStr
            };

            // Store in state & localStorage
            state.exams.push(newExam);
            localStorage.setItem("se_exams", JSON.stringify(state.exams));

            showToast("New examination paper encrypted & stored.", "success");
            
            // Route back to dashboard
            showView("adminDashboard");
            initAdminDashboard();
        } catch (err) {
            showToast("Failed to compile and encrypt exam.", "error");
            console.error(err);
        }
    });

    // ----------------------------------------------------
    // 9. Initial Entry Check
    // ----------------------------------------------------
    // Begin app by showing login screen
    showView("login");

});
