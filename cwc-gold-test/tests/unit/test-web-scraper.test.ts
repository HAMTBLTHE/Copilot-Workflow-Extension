/**
 * Web Scraper Tests
 */

import { describe, it, expect } from 'bun:test';
import { ClaudeScraper } from '../../src/scraping/claude-scraper';

describe('Claude Web Scraper', () => {
    let scraper: ClaudeScraper;

    it('should initialize scraper', () => {
        scraper = new ClaudeScraper();
        expect(scraper).toBeDefined();
    });

    it('should have scrapeDocumentation method', () => {
        scraper = new ClaudeScraper();
        expect(typeof scraper.scrapeDocumentation).toBe('function');
    });

    it('should have searchStackOverflow method', () => {
        scraper = new ClaudeScraper();
        expect(typeof scraper.searchStackOverflow).toBe('function');
    });

    it('should have getPackageInfo method', () => {
        scraper = new ClaudeScraper();
        expect(typeof scraper.getPackageInfo).toBe('function');
    });

    it('should have cache functionality', () => {
        scraper = new ClaudeScraper();
        const stats = scraper.getCacheStats();
        expect(stats).toHaveProperty('size');
        expect(stats).toHaveProperty('keys');
        expect(stats.size).toBe(0);
    });

    it('should clear cache', () => {
        scraper = new ClaudeScraper();
        scraper.clearCache();
        const stats = scraper.getCacheStats();
        expect(stats.size).toBe(0);
    });

    // Note: Actual scraping tests require API keys and network access
    // These are integration tests that should be run separately
});
