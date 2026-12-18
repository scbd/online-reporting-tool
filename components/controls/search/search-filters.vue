<template>
    <div>
        <CCollapse visible="true" class="mb-2">
            <CCard body-wrapper>
                <div id="filters" class="row p-2">
                    <div v-if="$slots.search" class="col-md-12 mb-2">
                        <slot name="search"></slot>
                    </div>
                    <div class="col-md-4" v-if="schemaTypeLists?.length && showRecordType" id="filterByRecordType">
                        <km-form-group :caption="t('filterByRecordType')">
                            <km-select v-if="countries" v-model="selectedRecordTypes" label="title"
                                track-by="identifier" value-key="identifier" :options="withCounts('recordTypes', schemaTypeLists, selectedRecordTypes)"
                                :close-on-select="false" :custom-label="customShortLabel($event, locale)"
                                :custom-selected-item="customSelectedItem" multiple="true" @update:modelValue="onFilterChange">
                            
                                <template #option="{ option }">
                                    <span :class="{ 'text-muted': countOf('recordTypes', option) === 0 }">{{ lstring(option.title, locale) }}</span>
                                    <span v-if="countOf('recordTypes', option) !== null" class="ms-1 text-muted">({{ countOf('recordTypes', option) }})</span>
                                </template>
                                <template v-if="facetCounts" #tag="{ option, remove }">
                                    <span class="multiselect__tag">
                                        <span>{{ lstring(option.title, locale) }} ({{ countOf('recordTypes', option) }})</span>
                                        <i class="multiselect__tag-icon" @mousedown.prevent="remove(option)"></i>
                                    </span>
                                </template>
                            </km-select>
                        </km-form-group>
                    </div>
                    <div class="col-md-4" id="filterByGlobalTargets" v-if="showTargets">
                        <km-form-group :caption="t('filterByGlobalTargets')">
                            <gbf-targets v-model="selectedGlobalTargets" :multiple="true" @update:modelValue="onFilterChange"></gbf-targets>
                        </km-form-group>
                    </div>
                    <div class="col-md-4" id="filterByGlobalGoals" v-if="showGoals">
                        <km-form-group :caption="t('filterByGlobalGoals')">
                            <gbf-goals v-model="selectedGlobalGoals" :multiple="true" @update:modelValue="onFilterChange"></gbf-goals>
                        </km-form-group>
                    </div>

                    <div class="col-md-4" id="filterByCountries" v-if="showCountries">
                        <km-form-group :caption="t('filterByCountries')">
                            <km-select v-if="countries" v-model="selectedCountries" label="title"
                                track-by="identifier" value-key="identifier" :options="withCounts('countries', countries, selectedCountries)"
                                :close-on-select="false" :custom-label="customShortLabel($event, locale)"
                                :custom-selected-item="customSelectedItem" multiple="true" @update:modelValue="onFilterChange">
                            
                                <template #option="{ option }">
                                    <span :class="{ 'text-muted': countOf('countries', option) === 0 }">{{ lstring(option.title, locale) }}</span>
                                    <span v-if="countOf('countries', option) !== null" class="ms-1 text-muted">({{ countOf('countries', option) }})</span>
                                </template>
                                <template v-if="facetCounts" #tag="{ option, remove }">
                                    <span class="multiselect__tag">
                                        <span>{{ lstring(option.title, locale) }} ({{ countOf('countries', option) }})</span>
                                        <i class="multiselect__tag-icon" @mousedown.prevent="remove(option)"></i>
                                    </span>
                                </template>
                            </km-select>
                        </km-form-group>
                    </div>
                    <div class="col-md-4" id="filterByRegions" v-if="showRegions">
                        <km-form-group :caption="t('filterByRegions')">
                            <km-select v-if="regions" v-model="selectedRegions" label="title" track-by="identifier"
                                value-key="identifier" :options="withCounts('regions', regions, selectedRegions)" :close-on-select="false"
                                :custom-label="customShortLabel($event, locale)"
                                :custom-selected-item="customSelectedItem" multiple="true" @update:modelValue="onFilterChange">
                            
                                <template #option="{ option }">
                                    <span :class="{ 'text-muted': countOf('regions', option) === 0 }">{{ lstring(option.title, locale) }}</span>
                                    <span v-if="countOf('regions', option) !== null" class="ms-1 text-muted">({{ countOf('regions', option) }})</span>
                                </template>
                                <template v-if="facetCounts" #tag="{ option, remove }">
                                    <span class="multiselect__tag">
                                        <span>{{ lstring(option.title, locale) }} ({{ countOf('regions', option) }})</span>
                                        <i class="multiselect__tag-icon" @mousedown.prevent="remove(option)"></i>
                                    </span>
                                </template>
                            </km-select>
                        </km-form-group>
                    </div>
                    <template v-if="showGbfFilters">
                    <div class="col-md-4" v-for="gbf in gbfFilters" :key="gbf.kind" :id="'filterBy' + gbf.kind">
                        <km-form-group :caption="t(gbf.caption)">
                            <km-select :model-value="gbf.model.value" label="title" track-by="identifier" value-key="identifier"
                                :options="withCounts(gbf.kind, gbfTerms(gbf), gbf.model.value)" :close-on-select="false"
                                :custom-label="gbfLabel" :custom-selected-item="customSelectedItem" multiple="true"
                                @update:modelValue="gbf.model.value = $event; onFilterChange()">
                                <template #option="{ option }">
                                    <span>{{ gbfLabel(option) }}</span>
                                    <span v-if="countOf(gbf.kind, option) !== null" class="ms-1 text-muted">({{ countOf(gbf.kind, option) }})</span>
                                </template>
                                <template v-if="facetCounts" #tag="{ option, remove }">
                                    <span class="multiselect__tag">
                                        <span>{{ gbfLabel(option) }} ({{ countOf(gbf.kind, option) }})</span>
                                        <i class="multiselect__tag-icon" @mousedown.prevent="remove(option)"></i>
                                    </span>
                                </template>
                            </km-select>
                        </km-form-group>
                    </div>
                    </template>
                    <slot name="custom-filters"></slot>
                    <div class="col-md-12 m-1">
                        <button class="btn btn-danger btn-sm" @click="clearFilters">{{ t('clearFilter') }}</button>
                        <slot name="action-buttons"></slot>
                    </div>
                </div>
            </CCard>
        </CCollapse>
        <!-- <CButton @click="showFilters = !showFilters" color="secondary" class="mb-1 float-start">
            <font-awesome-icon icon="fa-filter"></font-awesome-icon>
            {{ !showFilters ? t('showFilter') : t('hideFilter') }}
        </CButton> -->

    </div>
</template>
<i18n src="@/i18n/dist/components/controls/search/search-filters.json"></i18n>
<script setup lang="ts">
//@ts-nocheck

import { useThesaurusStore } from '@/stores/thesaurus';
import { useRealmConfStore } from '@/stores/realmConf';
import { useRoute, useRouter } from 'vue-router';


const emit = defineEmits(['onFilterChange', 'onClearFilter'])
const props = defineProps({
    schemaTypes : { type:Array<String>, default:undefined},
    schemaTitles: { type:Object, default:()=>({})}, // fallback titles for schemas missing from realmConf, keyed by schema
    facetCounts : { type:Object, default:null},     // { recordTypes, countries, regions }: identifier -> result count, shown in the dropdowns
    updateUrl   : { type:Boolean, default : true},
    showRecordType   : { type:Boolean, default : true},
    showTargets      : { type:Boolean, default : true},
    showGoals        : { type:Boolean, default : true},
    showCountries    : { type:Boolean, default : true},
    showRegions      : { type:Boolean, default : true},
    showGbfFilters   : { type:Boolean, default : false} // global targets, goals and the four indicator lists, with counts when facetCounts is given
});

defineExpose({setFilter})

const router = useRouter()
const route = useRoute()
const { t, locale }  = useI18n();
const thesaurusStore = useThesaurusStore();
const realmConfStore = useRealmConfStore();
const realmConf      = realmConfStore.realmConf;

const showFilters             = ref(false);
const headlineIndicators      = ref([]);
const componentIndicators     = ref([]);
const complementaryIndicators = ref([]);
const binaryIndicators        = ref([]);
const selectedGlobalTargets   = ref([]);
const selectedGlobalGoals     = ref([]);
const selectedCountries       = ref([]);
const selectedRegions         = ref([]);
const selectedRecordTypes      = ref([]);

const countries       = computed(() => (thesaurusStore.getDomainTerms(THESAURUS.COUNTRIES) || []).sort((a, b) => a.name.localeCompare(b.name)));
const regions         = computed(() => ((thesaurusStore.getDomainTerms(THESAURUS.REGIONS) || []).sort((a, b) => a.name.localeCompare(b.name))));
const schemaTypeLists = computed(()=>{
    return props.schemaTypes?.map((schema)=>{
        if(realmConf.schemas[schema]){
            return {
                identifier : schema,
                title : realmConf.schemas[schema].title
            }
        }

        return {
            identifier : schema,
            title : props.schemaTitles[schema] || { en : schema }
        }
    })
})

const gbfFilters = [
    { kind:'globalTargets',           domain:THESAURUS.GBF_GLOBAL_TARGETS,            caption:'filterByGlobalTargets',           model:selectedGlobalTargets },
    { kind:'globalGoals',             domain:THESAURUS.GBF_GLOBAL_GOALS,              caption:'filterByGlobalGoals',             model:selectedGlobalGoals },
    { kind:'headlineIndicators',      domain:THESAURUS.GBF_HEADLINE_INDICATORS,       caption:'filterByHeadlineIndicators',      model:headlineIndicators },
    { kind:'componentIndicators',     domain:THESAURUS.GBF_COMPONENT_INDICATORS,      caption:'filterByComponentIndicators',     model:componentIndicators },
    { kind:'complementaryIndicators', domain:THESAURUS.GBF_COMPLEMENTARY_INDICATORS,  caption:'filterByComplementaryIndicators', model:complementaryIndicators },
    { kind:'binaryIndicators',        domain:THESAURUS.GBF_BINARY_INDICATORS,         caption:'filterByBinaryIndicators',        model:binaryIndicators }
];

const gbfTerms = (gbf) => [...(thesaurusStore.getDomainTerms(gbf.domain) || [])].sort((a, b) => (a.name || a.identifier).localeCompare(b.name || b.identifier, undefined, { numeric:true }));
const gbfLabel = (option) => lstring(option.shortTitle || option.title, locale.value);

const filters : { [key:string] : any } = {
    'headlineIndicators'    :  headlineIndicators,
    'componentIndicators'   :  componentIndicators,
    'complementaryIndicators'   :  complementaryIndicators,
    'binaryIndicators'  :  binaryIndicators,
    'globalTargets' :  selectedGlobalTargets,
    'globalGoals'   :  selectedGlobalGoals,
    'countries' :  selectedCountries,
    'regions'   :  selectedRegions,
    'recordTypes'   :  selectedRecordTypes,
}

// null while counts are unavailable; 0 for values with no matching records
function countOf(kind:string, option:any){
    if(!props.facetCounts)
        return null;

    return props.facetCounts[kind]?.[option.identifier] || 0;
}

// With counts available, hide values that match nothing (keeping selected ones so their tags still render)
function withCounts(kind:string, options:any[], selected:any[]){
    if(!props.facetCounts)
        return options;

    const selectedIds = (selected || []).map(e => e?.identifier);

    return options.filter(o => countOf(kind, o) > 0 || selectedIds.includes(o.identifier));
}

const clearFilters = () => {
    selectedGlobalTargets.value = [];
    selectedGlobalGoals.value = [];
    headlineIndicators.value = [];
    componentIndicators.value = [];
    complementaryIndicators.value = [];
    binaryIndicators.value = [];
    selectedCountries.value = [];
    selectedRegions.value = [];
    selectedRecordTypes.value    = [];

    emit('onClearFilter');
    onFilterChange()
}

async function onFilterChange(){
    const filters = {
        headlineIndicators     : headlineIndicators.value?.map(e=>e.identifier),
        componentIndicators    : componentIndicators.value?.map(e=>e.identifier),
        complementaryIndicators: complementaryIndicators.value?.map(e=>e.identifier),
        binaryIndicators       : binaryIndicators.value?.map(e=>e.identifier),
        globalTargets          : selectedGlobalTargets.value?.map(e=>e.identifier),
        globalGoals            : selectedGlobalGoals.value?.map(e=>e.identifier),
        countries              : selectedCountries.value?.map(e=>e.identifier),
        regions                : selectedRegions.value?.map(e=>e.identifier),
        recordTypes            : selectedRecordTypes.value?.map(e=>e.identifier),
    }

    if(props.updateUrl){
        await router.push({
            path : route.fullPath,
            query : { 
                ...route.query,
                headlineIndicators     : filters.headlineIndicators,
                componentIndicators    : filters.componentIndicators,
                complementaryIndicators: filters.complementaryIndicators,
                binaryIndicators       : filters.binaryIndicators,
                globalTargets          : filters.globalTargets,
                globalGoals            : filters.globalGoals,
                countries              : filters.countries,
                regions                : filters.regions,
                recordTypes            : filters.recordTypes,
            }
        });
    }
    
    emit('onFilterChange', filters);
}

function setFilter(filter : string, values: string[]){
    if(filters[filter]){
        const refProp = filters[filter];
        refProp.value = values.map(e=>({identifier:e}));
        onFilterChange();
    }
}

onMounted(() => {
    const mapSelectedFilters = inject('mapSelectedFilters');

    thesaurusStore.loadDomainTerms(THESAURUS.COUNTRIES)
    thesaurusStore.loadDomainTerms(THESAURUS.REGIONS);

    if(props.showGbfFilters){
        gbfFilters.forEach(gbf => thesaurusStore.loadDomainTerms(gbf.domain));
    }

    if(props.updateUrl){
        for (const filter in filters) {
            if (Object.prototype.hasOwnProperty.call(filters, filter)) {
                const element = filters[filter];
                mapQueryString(filter, element);
                
            }
        }
    }
    if(mapSelectedFilters){
        for (const filter in filters) {
            if (Object.prototype.hasOwnProperty.call(filters, filter)) {
                const refProp = filters[filter];
                refProp.value = mapSelectedFilters(filter)||[];
                
            }
        }
    }

    onFilterChange();
})

function mapQueryString(queryName:string, refVariable:object){

    let queryValue = route?.query[queryName];
    if(queryValue){
        if(typeof queryValue == 'string')
            queryValue = [queryValue];

        refVariable.value = queryValue.map(e=>({identifier:e}));

        showFilters.value = true
    }
}
</script>

<style scoped></style>