import apiClient from "./client";

export const dashboardApi = {
  getKPIs: () =>
    apiClient.invoke("get_dashboard_kpis"),

  getToday: () =>
    apiClient.invoke("get_dashboard_today"),

  getAdvanced: (period = "mois") =>
    apiClient.invoke("get_dashboard_advanced", { period }),

  getChartCA: () =>
    apiClient.invoke("get_dashboard_chart_ca"),

  getRecentActivity: () =>
    apiClient.invoke("get_dashboard_recent_activity"),
};

export default dashboardApi;
