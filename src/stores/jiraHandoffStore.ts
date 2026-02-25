import { create } from 'zustand';

interface JiraHandoffData {
  ticketKey: string;
  prefill: {
    employeeId?: string;
    fullName?: string;
    firstName?: string;
    lastName?: string;
    email?: string;
    fatherName?: string;
    position?: string;
    department?: string;
    unit?: string;
    team?: string;
    directorate?: string;
    company?: string;
    phone?: string;
    startDate?: string;
    gender?: string;
    teamName?: string;
    unitName?: string;
  };
}

interface JiraHandoffStore {
  source: 'jira-webhook' | null;
  ticketKey: string | null;
  prefill: JiraHandoffData['prefill'] | null;
  
  setHandoff: (data: { source: 'jira-webhook'; ticketKey: string; prefill: JiraHandoffData['prefill'] }) => void;
  consumeHandoff: () => { ticketKey: string; prefill: JiraHandoffData['prefill'] } | null;
  clear: () => void;
}

export const useJiraHandoffStore = create<JiraHandoffStore>((set, get) => ({
  source: null,
  ticketKey: null,
  prefill: null,

  setHandoff: (data) => {
    console.log('🔄 Setting Jira handoff data:', data);
    set({
      source: data.source,
      ticketKey: data.ticketKey,
      prefill: data.prefill
    });
  },

  consumeHandoff: () => {
    const state = get();
    if (state.source === 'jira-webhook' && state.ticketKey && state.prefill) {
      console.log('📋 Consuming Jira handoff data:', state.ticketKey);
      return {
        ticketKey: state.ticketKey,
        prefill: state.prefill
      };
    }
    return null;
  },

  clear: () => {
    console.log('🧹 Clearing Jira handoff data');
    set({
      source: null,
      ticketKey: null,
      prefill: null
    });
  }
}));