import sys
sys.path.append("c:/Users/Navat/Downloads/ATLAS-Jobs-main/backend")

from app.jobs.scheduler import control_state

print("Status:", control_state.status)
print("Paused:", control_state.paused)
print("Stage:", control_state.running_stage)
print("Progress:", control_state.progress_percent, "%")
print("Archived jobs:", control_state.jobs_archived)
print("Live Logs:")
for l in control_state.live_logs[-20:]:
    print("  ", l)
