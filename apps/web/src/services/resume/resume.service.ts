import { apiClient } from "@/lib/api/api.client";
import { Resume } from "./resume.types";

interface ApiResume {
  id: string;
  originalFileName: string;
  fileSize: number;
  mimeType: string;
  version: number;
  uploadedAt: string;
}

const toResume = (resume: ApiResume): Resume => ({
  id: resume.id,
  filename: resume.originalFileName,
  fileSize: resume.fileSize,
  mimeType: resume.mimeType,
  uploadDate: resume.uploadedAt,
  version: resume.version,
});

export const resumeService = {
  async getResumes(): Promise<Resume[]> {
    const response = await apiClient.get("/resumes", { params: { limit: 100 } });
    return (response.data.data.resumes as ApiResume[]).map(toResume);
  },

  async uploadResume(file: File): Promise<Resume> {
    const formData = new FormData();
    formData.append("file", file);
    const response = await apiClient.post("/resumes", formData, {
      headers: { "Content-Type": "multipart/form-data" },
    });
    return toResume(response.data.data.resume);
  },

  async deleteResume(id: string): Promise<void> {
    await apiClient.delete(`/resumes/${id}`);
  },

  async getFile(id: string): Promise<Blob> {
    return (await apiClient.get(`/resumes/${id}/file`, { responseType: "blob" })).data;
  },
};
