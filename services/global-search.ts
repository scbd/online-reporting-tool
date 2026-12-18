//@ts-nocheck
import { compact } from 'lodash';
import { useRealmConfStore } from '@/stores/realmConf';
import { andOr, escape, parseSolrQuery, queryIndex } from '@/services/solr';

export const GLOBAL_SEARCH_SCHEMAS = [
    'nbsap',
    'nationalTarget7', 'nationalTarget7Mapping', 'nationalReport7', 'stakeholderCommitment', // ORT records
    'nationalTarget', 'nationalAssessment', 'nationalReport6'                               // legacy CHM records
];

// Records from the old CHM have no ORT view page; they are read from the chm realm.
const LEGACY_REALM = 'chm';

const COUNTRY_FIELD = 'government_s';
const REGION_FIELD  = 'government_REL_ss';
// Stakeholder commitments have no government_s: the country they cover is in coverageCountries_ss (never both fields on one record)
const COVERAGE_COUNTRY_FIELD = 'coverageCountries_ss';
const COVERAGE_REGION_FIELD  = 'coverageCountries_REL_ss';
// ...and the actor's own country is in jurisdictionCountries_ss; a country filter matches any of the three
const JURISDICTION_COUNTRY_FIELD = 'jurisdictionCountries_ss';

// Records match when either field holds the value
function eitherQuery(fields: string[], items: string[]) {
    const queries = compact(fields.map(field => arrayQuery(field, items)));

    return queries.length ? `(${queries.join(' OR ')})` : undefined;
}

function sumCounts(...counts: any[]) {
    const total: { [key: string]: number } = {};

    counts.forEach(c => Object.entries(c || {}).forEach(([key, n]) => total[key] = (total[key] || 0) + (n as number)));

    return total;
}

const lang = (locale: string) => (locale || 'en').toUpperCase();

function arrayQuery(field: string, items: string[]) {
    if (items?.length)
        return `${field}:(${items.map(escape).join(' ')})`;
}

// Words are escaped one by one; a "quoted phrase" stays together and is matched as a phrase
function splitTerms(text: string) {
    const parts = (text || '').match(/"[^"]+"|\S+/g) || [];

    return compact(parts.map(part => {
        if (part.length > 2 && part.startsWith('"') && part.endsWith('"'))
            return `"${part.slice(1, -1).trim().replace(/\s+/g, ' ').replace(/([\\"])/g, '\\$1')}"`;

        return escape(part.replace(/"/g, ''));
    }));
}

// Words are ANDed. OR between words alternates: "business OR industry" finds either.
// Lowercase "or" counts as the operator only in English ("or" is a word in French); "and" is just AND.
// Matches the UI language's text field as well as English.
function textQuery(terms: string[], locale: string) {
    const english = lang(locale) === 'EN';
    const isOr    = (term: string) => term === 'OR' || (english && term === 'or');
    const isAnd   = (term: string) => term === 'AND' || (english && term === 'and');
    const groups: string[][] = [[]];

    terms.forEach(term => {
        if (isOr(term))
            groups.push([]);
        else if (!isAnd(term))
            groups[groups.length - 1].push(term);
    });

    // only operator words typed: search for them as plain words
    if (!groups.some(g => g.length))
        groups[0] = terms.map(term => `"${term.replace(/\\/g, '')}"`);

    const clauses = groups.filter(g => g.length).map(g => `(${g.join(' AND ')})`);

    if (!clauses.length)
        return '*:*';

    const joined = `(${clauses.join(' OR ')})`;
    const fields = [...new Set(['EN', lang(locale)])];

    return `(${fields.map(f => `text_${f}_txt:${joined}`).join(' OR ')})`;
}

// Tagged so each filter's facet counts can ignore that filter's own selection
const tagged = (tag: string, query?: string) => query && `{!tag=${tag}}${query}`;

// Global Biodiversity Framework filters; these fields exist only on 7th-report national targets and mappings
const GBF_FIELDS: { [filter: string]: string } = {
    globalTargets          : 'globalTargetAlignment_ss',
    globalGoals            : 'globalGoalAlignment_ss',
    headlineIndicators     : 'headlineIndicators_ss',
    componentIndicators    : 'componentIndicators_ss',
    complementaryIndicators: 'complementaryIndicators_ss',
    binaryIndicators       : 'binaryIndicators_ss'
};

const FACET_FIELDS = [
    '{!ex=recordTypes}schema_s',
    `{!ex=countries}${COUNTRY_FIELD}`,
    `{!ex=countries}${COVERAGE_COUNTRY_FIELD}`,
    `{!ex=countries}${JURISDICTION_COUNTRY_FIELD}`,
    `{!ex=regions}${REGION_FIELD}`,
    `{!ex=regions}${COVERAGE_REGION_FIELD}`,
    ...Object.entries(GBF_FIELDS).map(([filter, field]) => `{!ex=${filter}}${field}`)
];

function scopeQueries(filters: any) {
    const selectedSchemas = (filters?.recordTypes || []).filter((s: string) => GLOBAL_SEARCH_SCHEMAS.includes(s));

    return compact([
        arrayQuery('schema_s', GLOBAL_SEARCH_SCHEMAS), // always: only the record types global search covers
        tagged('recordTypes', arrayQuery('schema_s', selectedSchemas)),
        tagged('countries', eitherQuery([COUNTRY_FIELD, COVERAGE_COUNTRY_FIELD, JURISDICTION_COUNTRY_FIELD], filters?.countries)),
        tagged('regions', eitherQuery([REGION_FIELD, COVERAGE_REGION_FIELD], filters?.regions)),
        ...Object.entries(GBF_FIELDS).map(([filter, field]) => tagged(filter, arrayQuery(field, filters?.[filter])))
    ]);
}

function realmQuery() {
    const realm = useRealmConfStore().realmConf?.realm?.toLowerCase();

    return `realm_ss:(${compact([realm, LEGACY_REALM]).join(' ')})`;
}

// Solr snippets are raw record text with <em> markers: escape everything, then restore only <em>
export function sanitizeSnippet(snippet: string) {
    const escaped = snippet
        .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

    return escaped.replace(/&lt;em&gt;/g, '<em>').replace(/&lt;\/em&gt;/g, '</em>');
}

function pickSnippet(highlight: any) {
    for (const snippets of Object.values(highlight || {})) {
        const found = (snippets as string[]).find(s => s?.trim());
        if (found)
            return `…${sanitizeSnippet(found.trim())}…`;
    }
}

function localizeDoc(doc: any, highlighting: any) {
    return {
        ...doc,
        recTitle  : doc.titleLocal || doc.recTitle,
        recSnippet: pickSnippet(highlighting?.[doc.id])
    };
}

// Record types that have a download definition (app-data/download-schemas.ts); the legacy CHM types have none
export const GLOBAL_SEARCH_EXPORT_SCHEMAS = ['nbsap', 'nationalTarget7', 'nationalTarget7Mapping', 'nationalReport7', 'stakeholderCommitment'];

function baseQuery({ text, locale, filters }: any) {
    const terms = splitTerms(text);

    return {
        query     : terms.length ? textQuery(terms, locale) : '*:*',
        fieldQuery: scopeQueries(filters),
        realmQuery: realmQuery(),
        sort      : 'updatedDate_dt desc'
    };
}

// The current search (text and filters) as a query for the export dialogs
export const exportQuery = baseQuery;

export async function searchGlobal({ text, locale, filters, page, rowsPerPage, extraFields }: any) {
    const terms = splitTerms(text);
    const L = lang(locale);

    const result = await queryIndex(parseSolrQuery({
        ...baseQuery({ text, locale, filters }),
        start          : (page - 1) * rowsPerPage,
        rowsPerPage,
        additionalFields: `realm_ss, titleLocal:title_${L}_t${extraFields ? `, ${extraFields}` : ''}`,
        highlight     : terms.length > 0,
        highlightFields: `text_EN_txt${L === 'EN' ? '' : `,text_${L}_txt`}`,
        facet          : true,
        facetFields    : FACET_FIELDS
    }, locale));

    return {
        docs    : result.docs.map(doc => localizeDoc(doc, result.highlighting)),
        numFound: result.numFound,
        counts  : {
            recordTypes: result.facets?.schema_s || {},
            countries  : sumCounts(result.facets?.[COUNTRY_FIELD], result.facets?.[COVERAGE_COUNTRY_FIELD], result.facets?.[JURISDICTION_COUNTRY_FIELD]),
            regions    : sumCounts(result.facets?.[REGION_FIELD], result.facets?.[COVERAGE_REGION_FIELD]),
            ...Object.fromEntries(Object.entries(GBF_FIELDS).map(([filter, field]) => [filter, result.facets?.[field] || {}]))
        }
    };
}

function titleWords(text: string) {
    return (text || '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
}

// Completes the last word typed: up to 3 words taken from the titles of matching records,
// and up to 5 of those records. Scoped by the current filters.
export async function suggestGlobal({ text, locale, filters }: any) {
    const trimmed = (text || '').trimStart();
    const words   = trimmed.split(/\s+/);
    const prefix  = words.pop().toLowerCase();

    if (/\s$/.test(trimmed) || prefix.length < 2)
        return { terms: [], records: [] };

    const L        = lang(locale);
    const prior    = splitTerms(words.join(' '));
    const titles   = [...new Set(['EN', L])].map(f => `title_${f}_t:${escape(prefix)}*`);
    const clauses  = [`(${titles.join(' OR ')})`];

    if (prior.length)
        clauses.push(textQuery(prior, locale));

    const result = await queryIndex(parseSolrQuery({
        query          : andOr(clauses, 'AND'),
        fieldQuery     : scopeQueries(filters),
        realmQuery     : realmQuery(),
        sort           : 'updatedDate_dt desc',
        rowsPerPage    : 25,
        additionalFields: `realm_ss, titleLocal:title_${L}_t`
    }, locale));

    const docs   = result.docs.map(doc => localizeDoc(doc, null));
    const counts = new Map<string, number>();

    result.docs.forEach(doc => {
        [doc.recTitle, doc.titleLocal].forEach(title => {
            titleWords(title).forEach(word => {
                const key = word.toLowerCase();
                if (key.startsWith(prefix) && key.length > prefix.length)
                    counts.set(key, (counts.get(key) || 0) + 1);
            });
        });
    });

    const terms = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3)
        .map(([word]) => [...words, word].join(' '));

    return { terms, records: docs.slice(0, 5) };
}

// The four scorecard rows of the country profile and the record types each one covers
export const COUNTRY_PROFILE_ROWS = [
    { key: 'nbsap',                  schemas: ['nbsap'] },
    { key: 'nationalTargets',        schemas: ['nationalTarget7', 'nationalTarget7Mapping'] },
    { key: 'nationalReport7',        schemas: ['nationalReport7'] },
    { key: 'stakeholderCommitments', schemas: ['stakeholderCommitment'] }
];


// Published records per country for each profile row: { [countryCode]: { [rowKey]: count } }
// One facet query per row; NBSAPs in Draft status do not count (same rule as the country profile)
export async function countRecordsByCountry() {
    const results = await Promise.all(COUNTRY_PROFILE_ROWS.map(row => queryIndex(parseSolrQuery({
        query      : '*:*',
        fieldQuery : compact([arrayQuery('schema_s', row.schemas), row.key === 'nbsap' && '-statusOfTheDocument_EN_s:Draft']),
        realmQuery : realmQuery(),
        rowsPerPage: 0,
        facet      : true,
        facetFields: [COUNTRY_FIELD, COVERAGE_COUNTRY_FIELD, JURISDICTION_COUNTRY_FIELD]
    }))));

    const counts: { [code: string]: { [key: string]: number } } = {};

    COUNTRY_PROFILE_ROWS.forEach((row, i) => {
        const byCountry = sumCounts(results[i].facets?.[COUNTRY_FIELD], results[i].facets?.[COVERAGE_COUNTRY_FIELD], results[i].facets?.[JURISDICTION_COUNTRY_FIELD]);

        Object.entries(byCountry).forEach(([code, n]) => {
            counts[code] = counts[code] || {};
            counts[code][row.key] = n;
        });
    });

    return counts;
}
