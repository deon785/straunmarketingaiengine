// src/errorTracker.js
import { supabase } from './lib/supabase';

class ErrorTracker {
    constructor() {
        this.errorCache = [];
        this.batchSize = 10;
        this.flushInterval = 30000; // 30 seconds
        this.isFlushing = false;
        
        // Start auto-flush
        setInterval(() => this.flush(), this.flushInterval);
    }

    async trackError(error, context = {}) {
        try {
            // ✅ Extract the exact file and line number from the stack trace
            let errorLocation = 'Unknown';
            if (error.stack) {
                const stackLines = error.stack.split('\n');
                // Usually the 2nd line contains the file path
                if (stackLines.length > 1) {
                    // Regex to find something like /src/App.jsx:45:12
                    const match = stackLines[1].match(/\((.*?):(\d+):(\d+)\)/) || stackLines[1].match(/at (.*?):(\d+):(\d+)/);
                    if (match) {
                        // Get just the file name (e.g., AdminDashboard.jsx)
                        const fullPath = match[1];
                        const fileName = fullPath.split('/').pop();
                        errorLocation = `${fileName}:${match[2]}`; 
                    }
                }
            }

            const errorData = {
                // ✅ If we found the location, use it as the error code!
                error_code: error.code || errorLocation || 'UNKNOWN_ERROR',
                error_message: error.message || 'Unknown error occurred',
                error_stack: error.stack,
                route: context.route || window.location.pathname,
                user_id: context.userId || null,
                user_agent: navigator.userAgent,
                severity: context.severity || 'error',
                timestamp: new Date().toISOString()
            };

            // Add to cache
            this.errorCache.push(errorData);

            // Update summary in real-time
            await this.updateSummary(errorData);

            // Flush if batch is full
            if (this.errorCache.length >= this.batchSize) {
                this.flush();
            }

            return errorData;
        } catch (err) {
            console.warn('ErrorTracker failed safely:', err);
        }
    }

    async updateSummary(errorData) {
        try {
            const result = await supabase.rpc('update_error_summary', {
                p_error_code: errorData.error_code,
                p_error_message: errorData.error_message,
                p_user_id: errorData.user_id
            });

            // ✅ Handle the result safely, checking if it's a valid object
            // This prevents the "L.rpc(...).catch is not a function" error
            if (result && typeof result.then === 'function') {
                await result;
            } else {
                console.log('Error summary update skipped (non-Promise response)');
            }

        } catch (e) {
            console.warn('Error updating summary:', e);
        }
    }

    async flush() {
        if (this.isFlushing || this.errorCache.length === 0) return;
        
        this.isFlushing = true;
        
        try {
            const errors = [...this.errorCache];
            this.errorCache = [];

            const { error } = await supabase
                .from('error_tracking')
                .insert(errors);

            if (error) {
                console.warn('Failed to flush errors:', error);
                this.errorCache = [...errors, ...this.errorCache];
            }
        } catch (e) {
            console.warn('Error flushing errors:', e);
        } finally {
            this.isFlushing = false;
        }
    }

    async getErrorSummary() {
        const { data, error } = await supabase
            .from('error_summary')
            .select('*')
            .order('total_occurrences', { ascending: false });

        if (error) return [];
        return data || [];
    }

    async getRecentErrors(limit = 100) {
        const { data, error } = await supabase
            .from('error_tracking')
            .select('*')
            .order('timestamp', { ascending: false })
            .limit(limit);

        if (error) return [];
        return data || [];
    }

    async resolveError(errorCode) {
        const { error } = await supabase
            .from('error_summary')
            .update({ resolved: true, updated_at: new Date().toISOString() })
            .eq('error_code', errorCode);

        return !error;
    }
}

const errorTracker = new ErrorTracker();
export default errorTracker;