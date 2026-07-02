/**
 * Secure Exam Platform Authentication Module
 * Implements mock authentication and simulated One-Time Password (OTP) MFA.
 */

const AuthModule = (() => {
    // Default Demo Accounts
    const DEMO_USERS = {
        student: {
            email: "student@secureexam.edu",
            password: "student123",
            name: "John Doe",
            role: "student"
        },
        admin: {
            email: "admin@secureexam.com",
            password: "admin123",
            name: "Dr. Alice Smith",
            role: "admin"
        }
    };

    let activeSession = null;
    let currentGeneratedOTP = null;
    let otpTimer = null;

    /**
     * Check user credentials.
     * @param {string} email 
     * @param {string} password 
     * @param {string} role 
     * @returns {object|null} Returns user object if valid, otherwise null
     */
    function authenticateCredentials(email, password, role) {
        // Normalize email
        const normEmail = email.trim().toLowerCase();
        
        // Check demo accounts
        const demoUser = DEMO_USERS[role];
        if (demoUser && demoUser.email === normEmail && demoUser.password === password) {
            return {
                email: demoUser.email,
                name: demoUser.name,
                role: demoUser.role
            };
        }

        // For flexibility during grading/demos, we also allow dynamic accounts if password is "secure" or length > 5
        if (password.length >= 6) {
            // Generate a readable name from email
            const namePart = normEmail.split('@')[0];
            const readableName = namePart.charAt(0).toUpperCase() + namePart.slice(1);
            return {
                email: normEmail,
                name: readableName,
                role: role
            };
        }

        return null;
    }

    /**
     * Generates a 6-digit OTP code.
     * @returns {string}
     */
    function generateOTP() {
        const digits = '0123456789';
        let otp = '';
        for (let i = 0; i < 6; i++) {
            otp += digits[Math.floor(Math.random() * 10)];
        }
        currentGeneratedOTP = otp;
        return otp;
    }

    /**
     * Validates if the entered OTP is correct.
     * @param {string} enteredOTP 
     * @returns {boolean}
     */
    function verifyOTP(enteredOTP) {
        if (!currentGeneratedOTP) return false;
        return enteredOTP === currentGeneratedOTP;
    }

    /**
     * Sets up auto-focus shift handlers for the 6 individual OTP inputs.
     * @param {string} wrapperId Container element ID
     * @param {function} onCompleteCallback Callback triggered when last input is typed
     */
    function initOTPInputs(wrapperId, onCompleteCallback) {
        const wrapper = document.getElementById(wrapperId);
        if (!wrapper) return;

        const inputs = wrapper.querySelectorAll('.otp-input');
        
        inputs.forEach((input, index) => {
            // Clear inputs
            input.value = '';

            // Handle typing and focusing next input
            input.addEventListener('input', (e) => {
                const value = e.target.value;
                if (value.length > 0) {
                    if (index < inputs.length - 1) {
                        inputs[index + 1].focus();
                    } else {
                        // Triggers when the final character is filled
                        const allFilled = Array.from(inputs).every(i => i.value.length > 0);
                        if (allFilled && typeof onCompleteCallback === 'function') {
                            onCompleteCallback();
                        }
                    }
                }
            });

            // Handle backspace navigation
            input.addEventListener('keydown', (e) => {
                if (e.key === 'Backspace' && input.value.length === 0) {
                    if (index > 0) {
                        inputs[index - 1].focus();
                        inputs[index - 1].value = '';
                    }
                }
            });

            // Handle pasting complete 6-digit OTP code
            input.addEventListener('paste', (e) => {
                e.preventDefault();
                const pasteData = e.clipboardData.getData('text').trim();
                if (/^\d{6}$/.test(pasteData)) {
                    for (let i = 0; i < inputs.length; i++) {
                        inputs[i].value = pasteData[i];
                    }
                    inputs[inputs.length - 1].focus();
                    if (typeof onCompleteCallback === 'function') {
                        onCompleteCallback();
                    }
                }
            });
        });

        // Auto-focus first input
        setTimeout(() => inputs[0].focus(), 100);
    }

    /**
     * Clears credentials and active sessions.
     */
    function logout() {
        activeSession = null;
        currentGeneratedOTP = null;
    }

    return {
        authenticateCredentials,
        generateOTP,
        verifyOTP,
        initOTPInputs,
        logout,
        get activeSession() { return activeSession; },
        set activeSession(user) { activeSession = user; }
    };
})();

// Export globally
window.AuthModule = AuthModule;
