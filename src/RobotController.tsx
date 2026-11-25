import { directions, originalMotionCommands, poses, type ControllerBlock } from "../shared/controller";
import { UIIcon } from "./UIIcon";

export function RobotController({
  status, hostname, motionAvailable, advertisedCommands = originalMotionCommands, canSend, canStop, stopping, error, send, stop,
}: {
  status: string;
  hostname?: string;
  motionAvailable: boolean;
  advertisedCommands?: readonly string[];
  canSend: boolean;
  canStop: boolean;
  stopping: boolean;
  error?: string;
  send: (type: ControllerBlock) => void;
  stop: () => void;
}) {
  return (
    <div className="robot-controller">
      <div className="controller-heading">
        <h1>Sesame Controller</h1>
        <p role="status">{status}</p>
      </div>
      <div className="controller-panels">
        <section className="controller-section" aria-labelledby="movement-heading">
          <h2 id="movement-heading">Movement</h2>
          <p>Each tap walks or turns for one second.</p>
          <div className="controller-directions">
            {directions.map(({ type, command, label }) => (
              <button
                key={type}
                className={`controller-direction ${command}`}
                disabled={!canSend || !advertisedCommands.includes(command)}
                onClick={() => send(type)}
              >
                <UIIcon name="play" />
                {label}
              </button>
            ))}
          </div>
          <button className="controller-stop" disabled={!canStop} onClick={stop}>
            <UIIcon name="stop" /> {stopping ? "Stopping…" : "Stop All"}
          </button>
        </section>
        <section className="controller-section" aria-labelledby="poses-heading">
          <h2 id="poses-heading">Poses &amp; animations</h2>
          <div className="controller-poses">
            {poses.map(({ type, command, label }) => (
              <button
                key={type}
                disabled={!canSend || !advertisedCommands.includes(command)}
                onClick={() => send(type)}
              >
                {label}
              </button>
            ))}
          </div>
        </section>
      </div>
      {error && <p className="controller-error" role="alert">{error}</p>}
      {hostname && !motionAvailable && (
        <a href={`http://${hostname}/`} target="_blank" rel="noopener noreferrer">
          Open the robot’s built-in controller
        </a>
      )}
    </div>
  );
}
