<template>
    <km-link :to="link.url" :target="link.external ? '_blank' : linkTarget" class="unset-anchor search-item" title="">
        <CCard class="mb-3 border-left-3 border-left-info">
            <CCardBody>
                <CCardTitle>{{document.recTitle}}</CCardTitle>
                <CCardText>
                    <div v-if="document.recSnippet" class="limited-text" v-html="document.recSnippet"></div>
                    <div v-else class="limited-text">{{ document.recSummary }}</div>
                    <div class="mt-2">
                        <span v-for="(target, index) in document.globalTargetAlignment_ss" :key="target">
                            <strong class="text-muted">{{ target }}</strong>
                            <span class="m-2" v-if="index < document.globalTargetAlignment_ss.length-1">|</span>
                        </span>
                        <span v-for="(target, index) in document.globalGoalAlignment_ss" :key="target">
                            <span class="m-2" v-if="document.globalTargetAlignment_ss.length">|</span>
                            <strong class="text-muted">{{ target }}</strong>
                            <span class="m-2" v-if="index < document.globalGoalAlignment_ss.length-1">|</span>
                        </span>
                        <span v-if="document.globalGoalOrTarget_s">
                            <strong class="text-muted">{{ document.globalGoalOrTarget_s }}</strong>
                        </span>
                    </div>
                </CCardText>
                <CCardText>
                    <slot name="metadata" :document="document">
                        <small class="me-2 fs-6">{{document.schema_EN_s}}</small>|
                        <small class="me-2 fs-6" v-if="document.government_EN_s">{{document.government_EN_s}}|</small>
                        <small class="me-2 fs-6">{{formatDate(document.recDate)}}</small>
                    </slot>
                </CCardText>
            </CCardBody>
        </CCard>
    </km-link>
</template>

<script setup lang="ts">
//@ts-nocheck
    import KmLink from '../KmLink.vue';
    import { useRealmConfStore } from '@/stores/realmConf';
    import { resolveSearchRecordLink } from '@/utils/search-record-link';
    const props = defineProps({
        document : {type:Object, required:true},
        linkTarget : {type:String, default:'_blank'}
    });

    const { $appRoutes:appRoutes } = useNuxtApp();

    const realm = useRealmConfStore().realmConf?.realm;

    const link = computed(()=> resolveSearchRecordLink(props.document, appRoutes, realm));
</script>

<style scoped>
    
    .limited-text {
        display: -webkit-box;
        -webkit-box-orient: vertical;
        -webkit-line-clamp: 2;  /* Number of lines displayed before it truncate */
        overflow: hidden;
    }
</style>