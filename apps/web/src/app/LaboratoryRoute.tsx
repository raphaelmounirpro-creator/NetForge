import { lazy } from "react";

type LaboratoryPage = typeof import("../pages/LabPage").LabPage;

let loaded: LaboratoryPage | undefined;
let loading: Promise<{ default: LaboratoryPage }> | undefined;

export function loadLaboratoryPage(): Promise<{ default: LaboratoryPage }> {
  loading ??= import("../pages/LabPage").then(({ LabPage }) => {
    loaded = LabPage;
    return { default: LabPage };
  }, (error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

const LazyLaboratoryPage = lazy(loadLaboratoryPage);

export function LaboratoryRoute() {
  const Page = loaded ?? LazyLaboratoryPage;
  return <Page />;
}
