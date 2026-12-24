"""Rebuild Lado Organics' AST-only Graphify knowledge graph with zero LLM tokens."""
from __future__ import annotations

import json
from pathlib import Path

from graphify.analyze import god_nodes, suggest_questions, surprising_connections
from graphify.build import build_from_json
from graphify.cluster import cluster, score_all
from graphify.detect import detect
from graphify.diagnostics import diagnose_extraction
from graphify.export import to_json
from graphify.extract import collect_files, extract
from graphify.report import generate


EXCLUDED_DIRS = ["db", "public", ".agents", "artifacts", "tmp", ".next", "node_modules", "graphify-out"]


def main() -> None:
    resolved = Path(__file__).resolve()
    root = next((p for p in resolved.parents if (p / "package.json").exists()), resolved.parents[6])
    out_dir = root / "graphify-out"
    out_dir.mkdir(exist_ok=True)
    (out_dir / ".graphify_root").write_text(str(root), encoding="utf-8")

    detected = detect(root, extra_excludes=EXCLUDED_DIRS)
    code_files: list[Path] = []
    for entry in detected.get("files", {}).get("code", []):
        path = Path(entry)
        code_files.extend(collect_files(path) if path.is_dir() else [path])

    ast_res = extract(code_files, cache_root=root, root=root, parallel=False)
    for node in ast_res["nodes"]:
        node.setdefault("_origin", "ast")
    for edge in ast_res["edges"]:
        edge.setdefault("_origin", "ast")

    merged = {
        "nodes": ast_res["nodes"],
        "edges": ast_res["edges"],
        "hyperedges": [],
        "input_tokens": 0,
        "output_tokens": 0,
    }
    (out_dir / ".graphify_detect.json").write_text(json.dumps(detected, ensure_ascii=False), encoding="utf-8")
    (out_dir / ".graphify_ast.json").write_text(json.dumps(ast_res, ensure_ascii=False), encoding="utf-8")
    (out_dir / ".graphify_semantic.json").write_text(
        json.dumps({"nodes": [], "edges": [], "hyperedges": [], "input_tokens": 0, "output_tokens": 0}),
        encoding="utf-8",
    )
    (out_dir / ".graphify_extract.json").write_text(json.dumps(merged, ensure_ascii=False), encoding="utf-8")

    graph = build_from_json(merged, root=str(root), directed=False)
    communities = cluster(graph)
    cohesion = score_all(graph, communities)
    gods = god_nodes(graph)
    surprises = surprising_connections(graph, communities)
    labels = {cid: f"Community {cid}" for cid in communities}
    questions = suggest_questions(graph, communities, labels)
    to_json(graph, communities, str(out_dir / "graph.json"), force=True)
    report = generate(
        graph,
        communities,
        cohesion,
        labels,
        gods,
        surprises,
        detected,
        {"input": 0, "output": 0},
        str(root),
        suggested_questions=questions,
    )
    (out_dir / "GRAPH_REPORT.md").write_text(report, encoding="utf-8")
    diag = diagnose_extraction(merged, directed=False, root=str(root))
    print(
        f"GRAPH_OK nodes={graph.number_of_nodes()} edges={graph.number_of_edges()} "
        f"communities={len(communities)} files={len(code_files)} dangling={diag.get('dangling_endpoint_edges', 0)}"
    )


if __name__ == "__main__":
    main()
