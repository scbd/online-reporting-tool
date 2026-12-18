<template>
    <div class="country-profile">
        <div class="summary-strip d-flex flex-wrap justify-content-between align-items-center mb-4 p-3 rounded">
            <div>
                <h2 class="mb-0">{{ countryName }}</h2>
            </div>
            <div class="text-end" v-if="!loading && !failed && alignedTargets">
                <div class="display-6 fw-semibold lh-1">{{ alignedTargets }}<span class="fs-5 text-muted"> / {{ COUNTRY_PROFILE_GBF_TARGETS }}</span></div>
                <small class="text-muted">{{ t('alignment') }}</small>
            </div>
        </div>

        <km-spinner v-if="loading" center></km-spinner>
        <CAlert color="danger" v-else-if="failed">{{ t('loadFailed') }}</CAlert>

        <div class="row" v-else>
            <div class="col-md-6 mb-3" v-for="row in rows" :key="row.key">
                <CCard class="h-100" :class="{ 'border-dashed': !row.reported }">
                    <CCardBody>
                        <div class="d-flex justify-content-between align-items-start">
                            <CCardTitle>{{ t(`rows.${row.key}`) }}</CCardTitle>
                            <span class="badge" :class="freshnessClass[row.freshness]">{{ t(`freshness.${row.freshness}`) }}</span>
                        </div>
                        <div v-if="row.reported">
                            <div class="fs-5 fw-semibold">{{ t(row.headline.key, row.headline.params, row.headline.params.count ?? 1) }}</div>
                            <div class="text-muted"><small>{{ t('newest', { date: formatDate(row.newest) }) }}</small></div>
                        </div>
                        <div v-else class="text-muted">{{ t('notReported') }}</div>
                        <div v-if="row.key === 'stakeholderCommitments'" class="text-muted mt-1"><small>{{ t('stakeholderNote') }}</small></div>
                        <NuxtLink v-if="row.reported" class="stretched-link mt-2 d-inline-block" :to="row.link">{{ t('viewRecords') }}</NuxtLink>
                    </CCardBody>
                </CCard>
            </div>
        </div>
    </div>
</template>
<i18n src="@/i18n/dist/components/controls/country/country-profile.json"></i18n>
<script setup lang="ts">
//@ts-nocheck
import { useThesaurusStore } from '@/stores/thesaurus';
import { COUNTRY_PROFILE_GBF_TARGETS } from '@/composables/country-profile';

const props = defineProps({
    code: { type: String, required: true }
});

const { t, locale } = useI18n();
const thesaurusStore = useThesaurusStore();

const { rows, loading, failed, load } = useCountryProfile({ kind: 'country', code: props.code });

const alignedTargets = computed(() => rows.value.find(r => r.key === 'nationalTargets')?.alignedTargets || 0);

const freshnessClass = { current: 'bg-success', dated: 'bg-warning text-dark', stale: 'bg-danger', none: 'bg-secondary' };

const countryName = computed(() => {
    const term = thesaurusStore.getTerm(props.code.toLowerCase()) ||
                 (thesaurusStore.getDomainTerms(THESAURUS.COUNTRIES) || []).find(c => c.identifier === props.code.toLowerCase());

    return term ? lstring(term.title, locale.value) : props.code.toUpperCase();
});

const crumbLabels = useState('breadcrumbLabels', () => ({}));

// the breadcrumb shows the country name instead of its code
watch(countryName, (name) => { crumbLabels.value[props.code] = name; }, { immediate: true });

onMounted(async () => {
    thesaurusStore.loadDomainTerms(THESAURUS.COUNTRIES);
    await load();
});
</script>
<style scoped>
.summary-strip { background: var(--cui-tertiary-bg, #f3f4f7); }
.border-dashed { border-style: dashed; }
</style>
