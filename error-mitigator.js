/**
 * Error Mitigator - System Integration Component
 * 
 * Handles error tracking, reporting, and mitigation strategies
 */

class ErrorMitigator {
    constructor() {
        this.errors = new Map();
        this.errorCounts = new Map();
        this.mitigationStrategies = new Map();
        this.listeners = new Map();
        this.errorHistory = [];
        this.maxHistorySize = 1000;
        this.errorThreshold = 10; // Errors per minute threshold
        this.isMitigating = false;
    }

    /**
     * Add an error listener
     * @param {string} event - Event name
     * @param {Function} callback - Callback function
     */
    addListener(event, callback) {
        if (!this.listeners.has(event)) {
            this.listeners.set(event, []);
        }
        this.listeners.get(event).push(callback);
    }

    /**
     * Emit an event
     * @param {string} event - Event name
     * @param {Object} data - Event data
     */
    emit(event, data) {
        const callbacks = this.listeners.get(event) || [];
        for (const callback of callbacks) {
            try {
                callback(data);
            } catch (error) {
                console.error(`❌ Error in listener for ${event}:`, error);
            }
        }
    }

    /**
     * Record an error
     * @param {Object} errorData - Error information
     */
    recordError(errorData) {
        const {
            type = 'unknown',
            message,
            source,
            severity = 'medium',
            metadata = {},
            stackTrace = null
        } = errorData;

        const errorId = `err_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
        const timestamp = new Date().toISOString();

        const error = {
            id: errorId,
            type,
            message,
            source,
            severity,
            metadata,
            stackTrace,
            timestamp,
            mitigated: false,
            mitigationAttempted: false
        };

        // Store error
        this.errors.set(errorId, error);

        // Update error counts
        const countKey = `${type}_${source || 'unknown'}`;
        this.errorCounts.set(countKey, (this.errorCounts.get(countKey) || 0) + 1);

        // Add to history
        this.errorHistory.push(error);
        if (this.errorHistory.length > this.maxHistorySize) {
            this.errorHistory.shift();
        }

        // Check for error threshold exceeded
        const recentErrors = this.getRecentErrors(60000).filter(e => e.type === type).length;
        if (recentErrors >= this.errorThreshold) {
            this.emit('thresholdExceeded', { type, count: recentErrors });
        }

        // Emit error event
        this.emit('error', error);

        // Try mitigation if error is severe
        if (severity === 'high' || severity === 'critical') {
            this.attemptMitigation(error);
        }

        return errorId;
    }

    /**
     * Attempt to mitigate an error
     * @param {Object} error - Error object
     */
    async attemptMitigation(error) {
        if (error.mitigationAttempted) return;

        const strategy = this.mitigationStrategies.get(error.type);
        if (!strategy) {
            console.log(`⚠️ No mitigation strategy for error type: ${error.type}`);
            return;
        }

        try {
            error.mitigationAttempted = true;
            this.isMitigating = true;
            this.emit('mitigationStarted', error);

            console.log(`🛠️ Attempting mitigation for error: ${error.message}`);

            // Execute mitigation strategy
            const result = await strategy(error);

            if (result.success) {
                error.mitigated = true;
                error.mitigationResult = result;
                this.emit('mitigationSuccess', { error, result });
                console.log(`✅ Mitigation successful for error: ${error.id}`);
            } else {
                error.mitigationResult = result;
                this.emit('mitigationFailed', { error, result });
                console.error(`❌ Mitigation failed for error: ${error.id}`, result.error);
            }
        } catch (mitigationError) {
            error.mitigationError = mitigationError.message;
            this.emit('mitigationError', { error, mitigationError });
            console.error(`❌ Mitigation error:`, mitigationError);
        } finally {
            this.isMitigating = false;
        }
    }

    /**
     * Register a mitigation strategy
     * @param {string} errorType - Error type to handle
     * @param {Function} strategy - Mitigation strategy function
     */
    registerMitigationStrategy(errorType, strategy) {
        this.mitigationStrategies.set(errorType, strategy);
        console.log(`🛡️ Registered mitigation strategy for: ${errorType}`);
    }

    /**
     * Get recent errors
     * @param {number} timeWindowMs - Time window in milliseconds
     * @returns {Array} Recent errors
     */
    getRecentErrors(timeWindowMs = 60000) {
        const cutoff = Date.now() - timeWindowMs;
        return this.errorHistory.filter(e => new Date(e.timestamp).getTime() > cutoff);
    }

    /**
     * Get error statistics
     * @returns {Object} Error statistics
     */
    getStatistics() {
        const recentErrors = this.getRecentErrors();
        const errorsByType = {};
        const errorsBySeverity = {
            low: 0,
            medium: 0,
            high: 0,
            critical: 0
        };

        for (const error of recentErrors) {
            errorsByType[error.type] = (errorsByType[error.type] || 0) + 1;
            if (errorsBySeverity[error.severity] !== undefined) {
                errorsBySeverity[error.severity]++;
            }
        }

        return {
            totalErrors: this.errorHistory.length,
            recentErrors: recentErrors.length,
            errorsByType,
            errorsBySeverity,
            mitigatedCount: [...this.errorHistory].filter(e => e.mitigated).length,
            unmitigatedCount: [...this.errorHistory].filter(e => !e.mitigated).length,
            isMitigating: this.isMitigating,
            topErrors: Object.entries(errorsByType)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 5)
                .map(([type, count]) => ({ type, count }))
        };
    }

    /**
     * Get error by ID
     * @param {string} errorId - Error ID
     * @returns {Object|null} Error object
     */
    getError(errorId) {
        return this.errors.get(errorId) || null;
    }

    /**
     * Get all errors with optional filtering
     * @param {Object} filters - Filter options
     * @returns {Array} Errors
     */
    getErrors(filters = {}) {
        let results = [...this.errorHistory];

        if (filters.type) {
            results = results.filter(e => e.type === filters.type);
        }
        if (filters.severity) {
            results = results.filter(e => e.severity === filters.severity);
        }
        if (filters.source) {
            results = results.filter(e => e.source === filters.source);
        }
        if (filters.mitigated !== undefined) {
            results = results.filter(e => e.mitigated === filters.mitigated);
        }

        return results.slice(filters.offset || 0, (filters.offset || 0) + (filters.limit || 100));
    }

    /**
     * Clear error history
     */
    clearHistory() {
        this.errorHistory = [];
        this.errors.clear();
        this.errorCounts.clear();
        console.log('🗑️ Error history cleared');
    }

    /**
     * Get system status for error monitoring
     * @returns {Object} Status object
     */
    getStatus() {
        const stats = this.getStatistics();
        return {
            timestamp: new Date().toISOString(),
            ...stats,
            mitigationStrategies: [...this.mitigationStrategies.keys()],
            activeListeners: [...this.listeners.entries()].map(([event, callbacks]) => ({
                event,
                count: callbacks.length
            }))
        };
    }
}

// Export singleton instance
const errorMitigator = new ErrorMitigator();

module.exports = {
    ErrorMitigator,
    errorMitigator,
    getErrorMitigator: () => errorMitigator
};
