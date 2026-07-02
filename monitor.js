/**
 * Secure Exam Platform Proctoring Monitor
 * Monitors browser events to detect tab switches, screen blur, and fullscreen exits.
 */

const ProctorMonitor = (() => {
    let isActive = false;
    let tabSwitchCount = 0;
    let blurCount = 0;
    let totalViolations = 0;
    const maxViolations = 3;
    
    let logs = [];
    let callbacks = {
        onViolation: null,
        onLimitExceeded: null,
        onStateChange: null
    };

    // Event listeners
    const handleVisibilityChange = () => {
        if (!isActive) return;

        if (document.hidden) {
            tabSwitchCount++;
            totalViolations++;
            logEvent("Tab Switched", "User switched away from the exam tab");
            
            if (callbacks.onViolation) {
                callbacks.onViolation("Tab Switch", totalViolations);
            }
            checkLimits();
        }
    };

    const handleWindowBlur = () => {
        if (!isActive) return;

        blurCount++;
        totalViolations++;
        logEvent("Window Blurred", "Exam window lost focus (e.g., clicked outside, opened console, changed applications)");

        if (callbacks.onViolation) {
            callbacks.onViolation("Focus Lost", totalViolations);
        }
        checkLimits();
    };

    const handleFullscreenChange = () => {
        if (!isActive) return;

        // If not in fullscreen mode
        if (!document.fullscreenElement) {
            totalViolations++;
            logEvent("Fullscreen Exited", "User exited fullscreen monitoring mode");

            if (callbacks.onViolation) {
                callbacks.onViolation("Fullscreen Exited", totalViolations);
            }
            checkLimits();
        }
    };

    function logEvent(type, description) {
        const timestamp = new Date().toLocaleTimeString();
        logs.push({
            timestamp,
            type,
            description
        });
        console.warn(`[Proctor Warning] ${type} at ${timestamp}: ${description}`);
    }

    function checkLimits() {
        if (totalViolations >= maxViolations) {
            logEvent("Terminated", "Exam terminated automatically due to security policy violations limit");
            if (callbacks.onLimitExceeded) {
                callbacks.onLimitExceeded(totalViolations);
            }
        }
    }

    /**
     * Start the proctoring monitor.
     * @param {object} cfg Callbacks configuration
     */
    function start(cfg = {}) {
        if (isActive) return;

        isActive = true;
        tabSwitchCount = 0;
        blurCount = 0;
        totalViolations = 0;
        logs = [];
        
        callbacks.onViolation = cfg.onViolation || null;
        callbacks.onLimitExceeded = cfg.onLimitExceeded || null;
        callbacks.onStateChange = cfg.onStateChange || null;

        // Log initiation
        logEvent("Proctoring Started", "Secure monitoring session initialized");

        // Request Fullscreen
        enterFullscreen();

        // Attach listeners
        document.addEventListener("visibilitychange", handleVisibilityChange);
        window.addEventListener("blur", handleWindowBlur);
        document.addEventListener("fullscreenchange", handleFullscreenChange);

        // Show proctor active banner/visuals
        if (callbacks.onStateChange) {
            callbacks.onStateChange(true);
        }
    }

    /**
     * Stop and cleanup listeners.
     */
    function stop() {
        if (!isActive) return;

        isActive = false;
        
        // Remove listeners
        document.removeEventListener("visibilitychange", handleVisibilityChange);
        window.removeEventListener("blur", handleWindowBlur);
        document.removeEventListener("fullscreenchange", handleFullscreenChange);

        // Exit fullscreen if active
        if (document.fullscreenElement) {
            document.exitFullscreen().catch(err => console.log("Error exiting fullscreen:", err));
        }

        if (callbacks.onStateChange) {
            callbacks.onStateChange(false);
        }
    }

    /**
     * Attempts to enter fullscreen mode.
     */
    function enterFullscreen() {
        const docEl = document.documentElement;
        if (docEl.requestFullscreen) {
            docEl.requestFullscreen().catch(err => {
                logEvent("Fullscreen Error", `Could not enforce fullscreen mode: ${err.message}`);
                console.error("Fullscreen Request Failed:", err);
            });
        }
    }

    return {
        start,
        stop,
        enterFullscreen,
        get tabSwitchCount() { return tabSwitchCount; },
        get blurCount() { return blurCount; },
        get totalViolations() { return totalViolations; },
        get maxViolations() { return maxViolations; },
        get logs() { return logs; },
        get isActive() { return isActive; }
    };
})();

// Export globally
window.ProctorMonitor = ProctorMonitor;
