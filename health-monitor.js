/**
 * Health Monitor - System Integration Component
 * 
 * Monitors system health, endpoints, and provides health check functionality
 */

class HealthMonitor {
    constructor() {
        this.components = new Map();
        this.checkInterval = null;
        this.checkIntervalMs = 30000; // Check every 30 seconds
        this.endpointChecks = new Map();
        this.lastCheck = null;
        this.history = [];
        this.maxHistorySize = 100;
    }

    /**
     * Register a component for health monitoring
     * @param {string} name - Component name
     * @param {Object} options - Component options
     * @param {Function} checkFn - Health check function
     */
    registerComponent(name, options = {}, checkFn = null) {
        this.components.set(name, {
            name,
            status: 'unknown',
            lastChecked: null,
            checkFn: checkFn || (async () => ({ healthy: true, message: 'OK' })),
            metadata: options.metadata || {},
            error: null
        });
        console.log(`🏥 Health monitor registered component: ${name}`);
    }

    /**
     * Register an endpoint for health checking
     * @param {string} name - Endpoint name
     * @param {string} url - Endpoint URL
     * @param {Object} options - Check options
     */
    registerEndpoint(name, url, options = {}) {
        this.endpointChecks.set(name, {
            name,
            url,
            method: options.method || 'GET',
            timeout: options.timeout || 5000,
            expectedStatus: options.expectedStatus || 200,
            headers: options.headers || {},
            status: 'unknown',
            lastChecked: null,
            latency: null,
            error: null
        });
        console.log(`🌐 Health monitor registered endpoint: ${name} (${url})`);
    }

    /**
     * Check health of a single component
     * @param {string} name - Component name
     * @returns {Promise<Object>} Health check result
     */
    async checkComponent(name) {
        const component = this.components.get(name);
        if (!component) {
            return { healthy: false, message: `Component not found: ${name}` };
        }

        try {
            const startTime = Date.now();
            const result = await component.checkFn();
            const latency = Date.now() - startTime;

            component.status = result.healthy ? 'healthy' : 'unhealthy';
            component.lastChecked = new Date().toISOString();
            component.latency = latency;
            component.error = result.error || null;
            component.message = result.message || (result.healthy ? 'OK' : 'FAIL');

            return {
                name,
                healthy: result.healthy,
                status: component.status,
                latency,
                message: component.message,
                metadata: component.metadata
            };
        } catch (error) {
            component.status = 'error';
            component.lastChecked = new Date().toISOString();
            component.error = error.message;

            return {
                name,
                healthy: false,
                status: 'error',
                latency: null,
                message: error.message,
                error: error.message
            };
        }
    }

    /**
     * Check health of all registered components
     * @returns {Promise<Object>} Composite health status
     */
    async checkAll() {
        const startTime = Date.now();
        const results = [];
        let allHealthy = true;

        for (const [name] of this.components) {
            const result = await this.checkComponent(name);
            results.push(result);
            if (!result.healthy) allHealthy = false;
        }

        // Check endpoints if configured
        const endpointResults = await this.checkEndpoints();
        results.push(...endpointResults.results);

        if (!endpointResults.allHealthy) allHealthy = false;

        const totalLatency = Date.now() - startTime;
        const status = allHealthy ? 'healthy' : 'degraded';

        this.lastCheck = {
            timestamp: new Date().toISOString(),
            status,
            allHealthy,
            totalLatency,
            componentCount: this.components.size,
            endpointCount: this.endpointChecks.size,
            results
        };

        // Add to history
        this.history.push(this.lastCheck);
        if (this.history.length > this.maxHistorySize) {
            this.history.shift();
        }

        return this.lastCheck;
    }

    /**
     * Check all registered endpoints
     * @returns {Promise<Object>} Endpoint check results
     */
    async checkEndpoints() {
        const results = [];
        let allHealthy = true;
        const http = require('http');

        for (const [name, endpoint] of this.endpointChecks) {
            const startTime = Date.now();
            
            try {
                const result = await new Promise((resolve, reject) => {
                    const req = http.request(endpoint.url, {
                        method: endpoint.method,
                        timeout: endpoint.timeout,
                        headers: endpoint.headers
                    }, (res) => {
                        let data = '';
                        res.on('data', chunk => data += chunk);
                        res.on('end', () => {
                            const isHealthy = res.statusCode === endpoint.expectedStatus;
                            resolve({
                                name,
                                url: endpoint.url,
                                status: res.statusCode,
                                expectedStatus: endpoint.expectedStatus,
                                healthy: isHealthy,
                                latency: Date.now() - startTime
                            });
                        });
                    });

                    req.on('error', (error) => {
                        resolve({
                            name,
                            url: endpoint.url,
                            healthy: false,
                            error: error.message,
                            latency: Date.now() - startTime
                        });
                    });

                    req.on('timeout', () => {
                        req.destroy();
                        resolve({
                            name,
                            url: endpoint.url,
                            healthy: false,
                            error: 'Timeout',
                            latency: Date.now() - startTime
                        });
                    });

                    if (endpoint.method !== 'GET' && endpoint.body) {
                        req.write(endpoint.body);
                    }
                    req.end();
                });

                endpoint.status = result.healthy ? 'healthy' : 'unhealthy';
                endpoint.lastChecked = new Date().toISOString();
                endpoint.latency = result.latency;
                endpoint.error = result.error || null;

                results.push(result);
                if (!result.healthy) allHealthy = false;
            } catch (error) {
                results.push({
                    name,
                    url: endpoint.url,
                    healthy: false,
                    error: error.message
                });
                allHealthy = false;
            }
        }

        return { allHealthy, results };
    }

    /**
     * Start automatic health checking
     * @param {number} intervalMs - Check interval in milliseconds
     */
    startMonitoring(intervalMs = null) {
        if (intervalMs) {
            this.checkIntervalMs = intervalMs;
        }

        if (this.checkInterval) {
            console.log('⚠️ Health monitoring already running');
            return;
        }

        console.log(`🏥 Starting health monitor (interval: ${this.checkIntervalMs}ms)`);
        
        // Run initial check
        this.checkAll().catch(console.error);
        
        // Set up interval
        this.checkInterval = setInterval(() => {
            this.checkAll().catch(console.error);
        }, this.checkIntervalMs);
    }

    /**
     * Stop automatic health checking
     */
    stopMonitoring() {
        if (this.checkInterval) {
            clearInterval(this.checkInterval);
            this.checkInterval = null;
            console.log('🏥 Health monitor stopped');
        }
    }

    /**
     * Get current system status
     * @returns {Object} System status
     */
    getSystemStatus() {
        const componentStatus = {};
        for (const [name, component] of this.components) {
            componentStatus[name] = {
                status: component.status,
                lastChecked: component.lastChecked,
                latency: component.latency,
                message: component.message,
                error: component.error
            };
        }

        const endpointStatus = {};
        for (const [name, endpoint] of this.endpointChecks) {
            endpointStatus[name] = {
                status: endpoint.status,
                lastChecked: endpoint.lastChecked,
                latency: endpoint.latency,
                url: endpoint.url
            };
        }

        return {
            timestamp: new Date().toISOString(),
            lastCheck: this.lastCheck,
            overallStatus: this.lastCheck?.status || 'unknown',
            components: componentStatus,
            endpoints: endpointStatus,
            monitoringActive: !!this.checkInterval,
            checkIntervalMs: this.checkIntervalMs
        };
    }

    /**
     * Get health check history
     * @param {number} limit - Maximum number of entries
     * @returns {Array} History entries
     */
    getHistory(limit = 10) {
        return this.history.slice(-limit);
    }

    /**
     * Check if system is healthy
     * @returns {boolean}
     */
    isHealthy() {
        return this.lastCheck?.allHealthy || false;
    }
}

// Export singleton instance
const healthMonitor = new HealthMonitor();

module.exports = {
    HealthMonitor,
    healthMonitor,
    getHealthMonitor: () => healthMonitor
};
