//@ts-nocheck
import { searchGlobal, COUNTRY_PROFILE_ROWS as ROWS } from '@/services/global-search';

// Only the country scope is implemented
export type Scope = { kind: 'country', code: string };

export const COUNTRY_PROFILE_GBF_TARGETS = 23;

const CURRENT_YEARS = 2;
const DATED_YEARS   = 5;

function freshnessOf(count: number, newest?: string) {
    if (!count || !newest)
        return 'none';

    const years = (Date.now() - new Date(newest).getTime()) / (365.25 * 24 * 3600 * 1000);

    if (years <= CURRENT_YEARS)
        return 'current';

    return years <= DATED_YEARS ? 'dated' : 'stale';
}

const yearOf = (date?: string) => date ? new Date(date).getUTCFullYear() : undefined;

// NBSAPs in Draft status are public but do not count as reported
const isReportedNbsap = (doc: any) => doc.nbsapStatus?.toLowerCase() !== 'draft';

function toRow(row: any, result: any, locale: string, localePath: any, code: string) {
    let docs  = result.docs;
    let count = result.numFound;
    let headline;
    let alignedTargets;

    if (row.key === 'nbsap') {
        docs  = docs.filter(isReportedNbsap);
        count = docs.length;

        if (count)
            headline = { key: 'headlineNbsap', params: { status: docs[0].nbsapStatus || '', year: yearOf(docs[0].nbsapStart || docs[0].recDate) } };
    } else if (row.key === 'nationalTargets') {
        const targets = result.counts.recordTypes.nationalTarget7 || 0;

        // a country can have mappings only
        if (count)
            headline = targets ? { key: 'headlineTargets', params: { count: targets } } : { key: 'headlineMappings', params: { count } };

        // targets only: mappings use globalGoalOrTarget_s instead
        alignedTargets = Object.keys(result.counts.globalTargets || {}).length;
    } else if (row.key === 'nationalReport7') {
        if (count)
            headline = { key: 'headlineNr7', params: { year: yearOf(docs[0]?.recDate) } };
    } else if (count) {
        headline = { key: 'headlineCommitments', params: { count } };
    }

    const newest = docs[0]?.recDate;

    return {
        key      : row.key,
        count,
        reported : count > 0,
        freshness: freshnessOf(count, newest),
        newest,
        headline,
        alignedTargets,
        link     : { path: localePath('/search', locale), query: { countries: code, recordTypes: row.schemas } }
    };
}

// Scorecard of a country's published ORT records: always four rows, empty ones are gaps
export function useCountryProfile(scope: Scope | string) {
    const { locale } = useI18n();
    const localePath = useLocalePath();
    const code       = (typeof scope === 'string' ? scope : scope.code).toLowerCase();

    const rows    = ref([]);
    const loading = ref(false);
    const failed  = ref(false);

    async function load() {
        loading.value = true;
        failed.value  = false;

        try {
            const results = await Promise.all(ROWS.map(row => searchGlobal({
                locale     : locale.value,
                filters    : { countries: [code], recordTypes: row.schemas },
                page       : 1,
                rowsPerPage: row.key === 'nbsap' ? 25 : 1,
                extraFields: 'nbsapStatus:statusOfTheDocument_EN_s, nbsapStart:startDate_dt'
            })));

            rows.value = ROWS.map((row, i) => toRow(row, results[i], locale.value, localePath, code));
        } catch (e) {
            failed.value = true;
            rows.value   = [];
        } finally {
            loading.value = false;
        }
    }

    return { code, rows, loading, failed, load };
}
