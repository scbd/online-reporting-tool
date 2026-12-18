//@ts-nocheck
import { SCHEMAS } from '@/utils/constants';

/**
 * Resolves where a search hit opens.
 *
 * Records from another realm (e.g. legacy CHM records, which ORT has no view page for)
 * link out to their own `url_ss`. The realm is only known when the query requested
 * `realm_ss`, so lists that don't request it behave exactly as before.
 */
export function resolveSearchRecordLink(document: any, appRoutes: any, currentRealm?: string) {

    const realms = (document.realm_ss || []).map((r: string) => r.toLowerCase());
    const isOtherRealm = realms.length > 0 && !realms.includes((currentRealm || '').toLowerCase());

    if (isOtherRealm && document.url_ss?.[0]) {
        return { url: document.url_ss[0], external: true };
    }

    let url = '';
    if (document.schema_s == SCHEMAS.NATIONAL_TARGET_7)
        url = appRoutes.NATIONAL_TARGETS_MY_COUNTRY_PART_I_VIEW;
    else if (document.schema_s == SCHEMAS.NATIONAL_TARGET_7_MAPPING)
        url = appRoutes.NATIONAL_TARGETS_MY_COUNTRY_PART_II_VIEW;
    else if (document.schema_s == SCHEMAS.NATIONAL_NBSAP)
        url = appRoutes.NATIONAL_REPORTS_NBSAP_VIEW;
    else if (document.schema_s == SCHEMAS.NATIONAL_REPORT_7)
        url = appRoutes.NATIONAL_REPORTS_NR7_VIEW;
    else
        url = document.url_ss[0];

    return { url: url.replace(':identifier', document.identifier_s), external: false };
}
